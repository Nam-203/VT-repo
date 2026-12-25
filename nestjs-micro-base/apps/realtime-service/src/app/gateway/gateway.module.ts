import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { jwtConfig } from '@libs/common';
import { ChatModule } from '../chat/chat.module';
import { RealtimeGateway } from './realtime.gateway';

@Module({
  imports: [JwtModule.registerAsync(jwtConfig), ChatModule],
  providers: [RealtimeGateway],
})
export class GatewayModule {}
