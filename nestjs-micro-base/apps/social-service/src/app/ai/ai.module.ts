import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Post } from '../posts/post.entity';
import { SocialGraphModule } from '../social-graph/social-graph.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';

@Module({
  imports: [TypeOrmModule.forFeature([Post]), SocialGraphModule],
  controllers: [AiController],
  providers: [AiService],
})
export class AiModule {}
