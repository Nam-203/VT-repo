import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserProfile } from '../profiles/user-profile.entity';
import {
  FollowRequest,
  UserBlock,
  UserFollow,
  UserMute,
} from './social-graph.entities';
import { SocialGraphController } from './social-graph.controller';
import { SocialGraphService } from './social-graph.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserFollow,
      FollowRequest,
      UserBlock,
      UserMute,
      UserProfile,
    ]),
  ],
  controllers: [SocialGraphController],
  providers: [SocialGraphService],
  exports: [SocialGraphService],
})
export class SocialGraphModule {}
