import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '@libs/common';
import { AppService } from './app.service';
import { HealthResponse } from './health/health.types';

@Public()
@Controller()
@ApiTags('health')
export class AppController {
  constructor(private readonly appService: AppService) {}

  /**
   * Health probe: gateway status plus downstream service reachability.
   */
  @Get('health')
  @ApiOperation({ summary: 'Check API gateway and downstream services health' })
  @ApiResponse({ status: 200, description: 'Health report' })
  @ApiResponse({ status: 503, description: 'One or more dependencies are down' })
  async getHealth(
    @Res({ passthrough: true }) res?: Response
  ): Promise<HealthResponse> {
    const report = await this.appService.checkHealth();
    if (report.status !== 'ok') {
      res?.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return report;
  }

  /**
   * Kubernetes liveness probe: confirms the gateway process is responsive.
   */
  @Get('health/liveness')
  @ApiOperation({ summary: 'Kubernetes liveness probe' })
  @ApiResponse({ status: 200, description: 'Gateway process is alive' })
  getLiveness(): { status: 'ok'; timestamp: string } {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  /**
   * Kubernetes readiness probe: verifies gateway and downstream services.
   */
  @Get('health/readiness')
  @ApiOperation({ summary: 'Kubernetes readiness probe' })
  @ApiResponse({ status: 200, description: 'Gateway readiness report' })
  @ApiResponse({ status: 503, description: 'One or more dependencies are down' })
  async getReadiness(
    @Res({ passthrough: true }) res?: Response
  ): Promise<HealthResponse> {
    const report = await this.appService.checkHealth();
    if (report.status !== 'ok') {
      res?.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return report;
  }
}
