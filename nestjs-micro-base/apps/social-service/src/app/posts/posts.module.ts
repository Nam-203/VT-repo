import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SettingsModule } from '../settings/settings.module';
import { SocialGraphModule } from '../social-graph/social-graph.module';
import { MediaModule } from '../media/media.module';
import { UserProfile } from '../profiles/user-profile.entity';
import { Post } from './post.entity';
import {
  Hashtag,
  PollOption,
  PollVote,
  PostBookmark,
  PostHashtag,
  PostLike,
  PostPoll,
  PostRepost,
} from './post-extras.entities';
import { PostsHydratorService } from './posts-hydrator.service';
import { PostsService } from './posts.service';
import { PostsController } from './posts.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Post,
      PostLike,
      PostRepost,
      PostBookmark,
      PostPoll,
      PollOption,
      PollVote,
      Hashtag,
      PostHashtag,
      UserProfile,
    ]),
    SettingsModule,
    SocialGraphModule,
    MediaModule,
  ],
  controllers: [PostsController],
  providers: [PostsHydratorService, PostsService],
  exports: [PostsService, PostsHydratorService],
})
export class PostsModule {}
