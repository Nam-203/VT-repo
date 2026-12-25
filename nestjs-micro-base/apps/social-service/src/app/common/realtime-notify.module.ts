import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import {
  REALTIME_TCP_CLIENT,
  RealtimeNotifyService,
} from './realtime-notify.service';

@Global()
@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: REALTIME_TCP_CLIENT,
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.TCP,
          options: {
            host: config.get<string>('REALTIME_SERVICE_HOST') ?? '127.0.0.1',
            port: Number(config.get<string>('REALTIME_SERVICE_TCP_PORT') ?? '3004'),
          },
        }),
      },
    ]),
  ],
  providers: [RealtimeNotifyService],
  exports: [RealtimeNotifyService],
})
export class RealtimeNotifyModule {}
