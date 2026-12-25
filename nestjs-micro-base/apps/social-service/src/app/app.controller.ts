import { Controller, Get } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { SOCIAL_PATTERNS } from '@libs/contracts';
import { Public } from '@libs/common';

@Controller()
export class AppController {
  @Public()
  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      service: 'social-service',
      timestamp: new Date().toISOString(),
    };
  }

  @MessagePattern(SOCIAL_PATTERNS.HEALTH)
  rpcHealth() {
    return {
      status: 'ok',
      service: 'social-service',
      timestamp: new Date().toISOString(),
    };
  }
}
