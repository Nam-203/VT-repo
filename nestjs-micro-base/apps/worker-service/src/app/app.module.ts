import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import {
  ConfigurationModule,
  DatabaseModule,
  EmailModule,
  MetricsModule,
  MongoDatabaseModule,
  QUEUE_NAMES,
  QueueModule,
  RedisModule,
} from '@libs/common';
import { AppController } from './app.controller';
import { MailProcessor } from './processors/mail.processor';
import {
  SOCIAL_WORKER_CLIENT,
  ScheduledPostsService,
} from './scheduled-posts.service';

@Module({
  imports: [
    ConfigurationModule,
    DatabaseModule,
    MongoDatabaseModule,
    RedisModule,
    QueueModule,
    BullModule.registerQueue({ name: QUEUE_NAMES.MAIL }),
    EmailModule,
    MetricsModule,
    ClientsModule.registerAsync([
      {
        name: SOCIAL_WORKER_CLIENT,
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.TCP,
          options: {
            host: config.get<string>('SOCIAL_SERVICE_HOST') ?? '127.0.0.1',
            port: Number(config.get<string>('SOCIAL_SERVICE_TCP_PORT') ?? '3002'),
          },
        }),
      },
    ]),
  ],
  controllers: [AppController],
  providers: [MailProcessor, ScheduledPostsService],
})
export class AppModule {}
