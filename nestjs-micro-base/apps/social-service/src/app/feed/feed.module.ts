import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SocialGraphModule } from '../social-graph/social-graph.module';
import { PostsModule } from '../posts/posts.module';
import { Post } from '../posts/post.entity';
import { Hashtag, PostHashtag } from '../posts/post-extras.entities';
import { FeedController } from './feed.controller';
import { FeedService } from './feed.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Post, Hashtag, PostHashtag]),
    SocialGraphModule,
    PostsModule,
  ],
  controllers: [FeedController],
  providers: [FeedService],
})
export class FeedModule {}
