import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { RoboflowModule } from '../roboflow/roboflow.module';

@Module({
  imports: [RoboflowModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
