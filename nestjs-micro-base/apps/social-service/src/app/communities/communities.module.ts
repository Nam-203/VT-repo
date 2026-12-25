import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserProfile } from '../profiles/user-profile.entity';
import { Post } from '../posts/post.entity';
import { PostsModule } from '../posts/posts.module';
import { Community, CommunityMember } from './community.entities';
import { CommunitiesService } from './communities.service';
import { CommunitiesController } from './communities.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Community, CommunityMember, UserProfile, Post]),
    PostsModule,
  ],
  controllers: [CommunitiesController],
  providers: [CommunitiesService],
  exports: [CommunitiesService],
})
export class CommunitiesModule {}
