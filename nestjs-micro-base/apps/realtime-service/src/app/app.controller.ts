import { Controller, Get } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { REALTIME_PATTERNS } from '@libs/contracts';
import { Public, RedisService } from '@libs/common';
import { RealtimeEmitterService } from './gateway/realtime-emitter.service';

@Controller()
export class AppController {
  constructor(
    private readonly redisService: RedisService,
    private readonly emitter: RealtimeEmitterService
  ) {}

  @Public()
  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      service: 'realtime-service',
      timestamp: new Date().toISOString(),
    };
  }

  @MessagePattern(REALTIME_PATTERNS.HEALTH)
  rpcHealth() {
    return {
      status: 'ok',
      service: 'realtime-service',
      timestamp: new Date().toISOString(),
    };
  }

  @MessagePattern(REALTIME_PATTERNS.PRESENCE_GET)
  async getPresence(@Payload() payload: { userId: string }) {
    const isOnline = await this.redisService.isUserOnline(payload.userId);
    return { userId: payload.userId, isOnline };
  }

  @MessagePattern(REALTIME_PATTERNS.DISCONNECT_USER)
  async disconnectUser(
    @Payload()
    payload: {
      userId: string;
      reason?: 'BANNED' | 'SUSPENDED' | 'LOGOUT_ALL';
    }
  ) {
    await this.emitter.disconnectUser(payload.userId, payload.reason);
    return { ok: true };
  }
}
