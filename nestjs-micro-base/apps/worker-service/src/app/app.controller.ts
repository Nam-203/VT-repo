import { Controller, Get } from '@nestjs/common';
import { Public } from '@libs/common';

@Controller()
export class AppController {
  @Public()
  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      service: 'worker-service',
      timestamp: new Date().toISOString(),
    };
  }
}
