import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { AppService } from './app.service';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

function parseNonNegativeInt(
  value: string | undefined,
  fallback: number,
  fieldName: string
) {
  if (value === undefined || value === '') {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new HttpException(
      `${fieldName} must be a non-negative integer`,
      HttpStatus.BAD_REQUEST
    );
  }

  return parsed;
}

function parsePageSize(value: string | undefined) {
  const pageSize = parseNonNegativeInt(value, DEFAULT_PAGE_SIZE, 'pageSize');
  if (pageSize === 0 || pageSize > MAX_PAGE_SIZE) {
    throw new HttpException(
      `pageSize must be between 1 and ${MAX_PAGE_SIZE}`,
      HttpStatus.BAD_REQUEST
    );
  }

  return pageSize;
}

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('presigned-urls')
  getPresignedUrls(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string
  ) {
    return this.appService.getImageUrls(
      parseNonNegativeInt(page, 0, 'page'),
      parsePageSize(pageSize)
    );
  }

  @Get('download')
  async downloadImage(@Query('key') key: string, @Res() res: Response) {
    if (!key || !(key.startsWith('uploads/') || key.startsWith('archive/'))) {
      throw new HttpException('Invalid key', HttpStatus.BAD_REQUEST);
    }
    const { stream, contentType } = await this.appService.downloadImage(key);
    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${key.split('/').pop()}"`,
    });
    stream.pipe(res);
  }

  @Delete('delete-images')
  async deleteImages(@Body() body: { keys: string[] }) {
    const { keys } = body;

    if (!keys || !Array.isArray(keys) || keys.length === 0) {
      throw new HttpException('Keys array is required', HttpStatus.BAD_REQUEST);
    }

    return this.appService.deleteImages(keys);
  }

  @Post('move-images')
  moveImages(@Body('keys') keys: string[]) {
    if (!keys || !Array.isArray(keys) || keys.length === 0) {
      throw new HttpException('Keys array is required', HttpStatus.BAD_REQUEST);
    }

    return this.appService.moveToArchive(keys);
  }
}
