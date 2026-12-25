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
import { RealtimeEmitterModule } from './gateway/realtime-emitter.module';
import { GatewayModule } from './gateway/gateway.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ChatModule } from './chat/chat.module';
import { CallsModule } from './calls/calls.module';

@Module({
  imports: [
    ConfigurationModule,
    DatabaseModule,
    MongoDatabaseModule,
    RedisModule,
    KafkaClientModule.register('realtime-service'),
    MetricsModule,
    RealtimeEmitterModule,
    NotificationsModule,
    ChatModule,
    CallsModule,
    GatewayModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
