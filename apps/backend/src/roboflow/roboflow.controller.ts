import { Controller, Post, Body } from '@nestjs/common';
import { RoboflowService } from './roboflow.service';

@Controller('roboflow')
export class RoboflowController {
  constructor(private readonly roboflowService: RoboflowService) {}

  @Post('upload')
  async uploadToRoboflow(
    @Body() body: { imageUrl: string; imageName: string }
  ) {
    return this.roboflowService.uploadImageToRoboflow(
      body.imageUrl,
      body.imageName
    );
  }
}
