import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaModule } from '../media/media.module';
import { SocialGraphModule } from '../social-graph/social-graph.module';
import { UserProfile } from '../profiles/user-profile.entity';
import { Reel, ReelBookmark, ReelComment, ReelLike } from './reel.entities';
import { ReelsController } from './reels.controller';
import { ReelsService } from './reels.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Reel,
      ReelLike,
      ReelBookmark,
      ReelComment,
      UserProfile,
    ]),
    MediaModule,
    SocialGraphModule,
  ],
  controllers: [ReelsController],
  providers: [ReelsService],
  exports: [ReelsService],
})
export class ReelsModule {}
