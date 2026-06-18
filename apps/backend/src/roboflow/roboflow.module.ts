import { Module } from '@nestjs/common';
import { RoboflowService } from './roboflow.service';
import { HttpModule } from '@nestjs/axios';
import { RoboflowController } from './roboflow.controller';

@Module({
  imports: [HttpModule],
  controllers: [RoboflowController],
  providers: [RoboflowService],
})
export class RoboflowModule {}
