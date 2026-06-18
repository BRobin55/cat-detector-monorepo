import { Injectable, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';

@Injectable()
export class RoboflowService {
  private readonly logger = new Logger(RoboflowService.name);

  private readonly ROBOFLOW_API_KEY = process.env.ROBOFLOW_API_KEY!;
  private readonly DATASET_ID =
    process.env.ROBOFLOW_DATASET_ID ?? 'cat-detector-ahb1w';

  constructor(private readonly httpService: HttpService) {}

  async uploadImageToRoboflow(imageUrl: string, imageName: string) {
    const uploadUrl = `https://api.roboflow.com/dataset/${this.DATASET_ID}/upload`;

    try {
      const response = await this.httpService.axiosRef.post(uploadUrl, null, {
        params: {
          api_key: this.ROBOFLOW_API_KEY,
          image: imageUrl,
          name: imageName,
        },
      });

      return {
        success: response.data.error ? false : true,
        data: response.data,
      };
    } catch (error: unknown) {
      const responseData =
        typeof error === 'object' && error !== null && 'response' in error
          ? (error as { response?: { data?: unknown } }).response?.data
          : undefined;
      const message = error instanceof Error ? error.message : undefined;

      this.logger.error(
        'Error uploading to Roboflow:',
        responseData ?? message ?? 'Unknown error'
      );
      throw new HttpException(
        { error: 'Failed to upload image to Roboflow' },
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }
}
