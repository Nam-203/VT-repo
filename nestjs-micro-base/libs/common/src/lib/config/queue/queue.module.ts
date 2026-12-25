import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';

export const QUEUE_NAMES = {
  MAIL: 'mail',
  MEDIA_IMAGE: 'media-image',
  MEDIA_VIDEO: 'media-video',
  NOTIFICATIONS: 'notifications',
  TRENDING: 'trending',
  SCHEDULED_POSTS: 'scheduled-posts',
  CLEANUP: 'cleanup',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

@Global()
@Module({
  imports: [
    ConfigModule,
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const password = configService.get<string>('REDIS_PASSWORD');
        return {
          connection: {
            host: configService.get<string>('REDIS_HOST') ?? 'localhost',
            port: parseInt(configService.get<string>('REDIS_PORT') ?? '6379', 10),
            ...(password ? { password } : {}),
            maxRetriesPerRequest: null,
          },
          defaultJobOptions: {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
            removeOnComplete: { count: 1000, age: 24 * 3600 },
            removeOnFail: { count: 5000 },
          },
        };
      },
    }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
