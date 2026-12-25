import { Injectable } from '@nestjs/common';
import { Socket } from 'net';
import {
  DOWNSTREAM_SERVICES,
  HEALTH_CHECK_TIMEOUT_MS,
} from './health/health.constants';
import { HealthResponse, ServiceHealth } from './health/health.types';

@Injectable()
export class AppService {
  getData(): { message: string } {
    return { message: 'Hello API' };
  }

  /**
   * Reports gateway health plus reachability of every downstream service.
   */
  async checkHealth(): Promise<HealthResponse> {
    const dependencies: ServiceHealth[] = await Promise.all(
      DOWNSTREAM_SERVICES.map((service) => this.probeService(service))
    );
    const isHealthy: boolean = dependencies.every((dep) => dep.status === 'up');
    return {
      status: isHealthy ? 'ok' : 'degraded',
      service: 'api-gateway',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies,
    };
  }

  private probeService(service: {
    readonly name: string;
    readonly host: string;
    readonly port: number;
  }): Promise<ServiceHealth> {
    const startedAt: number = Date.now();
    return new Promise<ServiceHealth>((resolve) => {
      const socket: Socket = new Socket();
      const finish = (isUp: boolean): void => {
        socket.destroy();
        resolve({
          name: service.name,
          status: isUp ? 'up' : 'down',
          responseTimeMs: Date.now() - startedAt,
        });
      };
      socket.setTimeout(HEALTH_CHECK_TIMEOUT_MS);
      socket.once('connect', () => finish(true));
      socket.once('timeout', () => finish(false));
      socket.once('error', () => finish(false));
      socket.connect(service.port, service.host);
    });
  }
}
