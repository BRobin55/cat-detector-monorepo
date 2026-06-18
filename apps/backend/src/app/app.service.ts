import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Readable } from 'stream';

import {
  S3Client,
  ListObjectsV2Command,
  GetObjectCommand,
  CopyObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const s3 = new S3Client({
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  region: process.env.AWS_REGION ?? 'eu-central-1',
});

const EVENT_GAP_DECI_SECONDS = 2 * 600; // 120 seconds between events
const DEFAULT_PAGE_SIZE = 20;

function getDeciSecondsFromUploadKey(key: string) {
  const fileName = key.replace(/^uploads\//, '').replace(/\.jpg$/i, '');
  const timestamp = Number(fileName.split('_')[0]);

  return Number.isFinite(timestamp) ? timestamp : null;
}

@Injectable()
export class AppService {
  private readonly BUCKET = process.env.AWS_BUCKET_NAME!;

  async getImageUrls(page = 0, pageSize = DEFAULT_PAGE_SIZE) {
    try {
      // Step 1: List all keys (no presigned URLs yet — cheap metadata-only calls)
      const allKeys: { key: string; deciSeconds: number }[] = [];
      let continuationToken: string | undefined;

      do {
        const data = await s3.send(
          new ListObjectsV2Command({
            Bucket: this.BUCKET,
            Prefix: 'uploads/',
            ContinuationToken: continuationToken,
          })
        );

        for (const item of data.Contents ?? []) {
          if (item.Key && !item.Key.endsWith('/')) {
            const deciSeconds = getDeciSecondsFromUploadKey(item.Key);
            if (deciSeconds !== null) {
              allKeys.push({
                key: item.Key,
                deciSeconds,
              });
            }
          }
        }

        continuationToken = data.NextContinuationToken;
      } while (continuationToken);

      // Step 2: Sort ascending, group into events
      allKeys.sort((a, b) => a.deciSeconds - b.deciSeconds);

      const allEvents: { images: typeof allKeys }[] = [];
      let currentEvent: { images: typeof allKeys } | null = null;

      for (const image of allKeys) {
        const lastDs = currentEvent?.images.at(-1)?.deciSeconds;
        if (!currentEvent || image.deciSeconds - lastDs! > EVENT_GAP_DECI_SECONDS) {
          currentEvent = { images: [image] };
          allEvents.push(currentEvent);
        } else {
          currentEvent.images.push(image);
        }
      }

      // Step 3: Newest first, paginate
      allEvents.reverse();
      const totalEvents = allEvents.length;
      const pageEvents = allEvents.slice(page * pageSize, (page + 1) * pageSize);

      // Step 4: Generate presigned URLs only for this page's events
      const events = await Promise.all(
        pageEvents.map(async (event, i) => {
          const images = await Promise.all(
            event.images.map(async (img) => ({
              key: img.key,
              url: await getSignedUrl(
                s3,
                new GetObjectCommand({ Bucket: this.BUCKET, Key: img.key }),
                { expiresIn: 3600 }
              ),
              deciSeconds: img.deciSeconds,
            }))
          );
          return { eventId: page * pageSize + i + 1, images };
        })
      );

      return {
        events,
        totalEvents,
        page,
        pageSize,
        hasMore: (page + 1) * pageSize < totalEvents,
      };
    } catch (err) {
      throw new HttpException(
        { error: 'Error: ' + err },
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  async downloadImage(key: string): Promise<{ stream: Readable; contentType: string }> {
    const data = await s3.send(
      new GetObjectCommand({ Bucket: this.BUCKET, Key: key })
    );
    return {
      stream: data.Body as Readable,
      contentType: data.ContentType ?? 'image/jpeg',
    };
  }

  async deleteImages(keys: string[]) {
    try {
      if (keys.length === 0) {
        throw new Error('No keys provided for deletion');
      }

      const command = new DeleteObjectsCommand({
        Bucket: this.BUCKET,
        Delete: {
          Objects: keys.map((key) => ({ Key: key })),
          Quiet: false,
        },
      });

      const response = await s3.send(command);

      return {
        success: true,
        deleted: response.Deleted?.map((item) => item.Key),
        errors: response.Errors,
      };
    } catch (error) {
      throw new HttpException(
        { error: `Error deleting images: ${(error as Error).message}` },
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  async moveToArchive(keys: string[]) {
    if (keys.length === 0) {
      throw new HttpException('No keys provided', HttpStatus.BAD_REQUEST);
    }

    const results = await Promise.allSettled(
      keys.map(async (key) => {
        const newKey = `archive/${key.replace(/^uploads\//, '')}`;
        await s3.send(
          new CopyObjectCommand({
            Bucket: this.BUCKET,
            CopySource: `${this.BUCKET}/${key}`,
            Key: newKey,
          })
        );
        await s3.send(
          new DeleteObjectCommand({ Bucket: this.BUCKET, Key: key })
        );
        return newKey;
      })
    );

    const moved: string[] = [];
    const errors: { key: string; error: string }[] = [];

    results.forEach((result, i) => {
      if (result.status === 'fulfilled') {
        moved.push(result.value);
      } else {
        errors.push({
          key: keys[i],
          error: (result.reason as Error)?.message ?? 'Unknown error',
        });
      }
    });

    return { success: errors.length === 0, moved, errors };
  }
}
