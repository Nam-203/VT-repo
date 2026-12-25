import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Post } from '../posts/post.entity';
import { PostsModule } from '../posts/posts.module';
import { SocialGraphModule } from '../social-graph/social-graph.module';
import { CustomFeed } from './custom-feed.entity';
import { CustomFeedsController } from './custom-feeds.controller';
import { CustomFeedsService } from './custom-feeds.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([CustomFeed, Post]),
    PostsModule,
    SocialGraphModule,
  ],
  controllers: [CustomFeedsController],
  providers: [CustomFeedsService],
})
export class CustomFeedsModule {}
