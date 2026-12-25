import { Module } from '@nestjs/common';
import {
  ConfigurationModule,
  DatabaseModule,
  KafkaClientModule,
  MetricsModule,
  MongoDatabaseModule,
  RedisModule,
} from '@libs/common';
import { AppController } from './app.controller';
import { SettingsModule } from './settings/settings.module';
import { ProfilesModule } from './profiles/profiles.module';
import { SocialGraphModule } from './social-graph/social-graph.module';
import { PostsModule } from './posts/posts.module';
import { FeedModule } from './feed/feed.module';
import { MediaModule } from './media/media.module';
import { SearchModule } from './search/search.module';
import { CommunitiesModule } from './communities/communities.module';
import { ModerationModule } from './moderation/moderation.module';
import { RealtimeNotifyModule } from './common/realtime-notify.module';
import { ReelsModule } from './reels/reels.module';
import { AiModule } from './ai/ai.module';
import { CreatorModule } from './creator/creator.module';
import { CustomFeedsModule } from './custom-feeds/custom-feeds.module';

@Module({
  imports: [
    ConfigurationModule,
    DatabaseModule,
    MongoDatabaseModule,
    RedisModule,
    KafkaClientModule.register('social-service'),
    MetricsModule,
    SettingsModule,
    ProfilesModule,
    SocialGraphModule,
    MediaModule,
    PostsModule,
    FeedModule,
    SearchModule,
    CommunitiesModule,
    ModerationModule,
    RealtimeNotifyModule,
    ReelsModule,
    AiModule,
    CreatorModule,
    CustomFeedsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
