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

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('presigned-urls')
  getPresignedUrls(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string
  ) {
    return this.appService.getImageUrls(
      parseInt(page ?? '0'),
      parseInt(pageSize ?? '20')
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
    return this.appService.moveToArchive(keys);
  }
}
