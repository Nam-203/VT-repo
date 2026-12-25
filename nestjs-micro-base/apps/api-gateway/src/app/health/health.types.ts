export type ServiceStatus = 'up' | 'down';

export interface ServiceHealth {
  readonly name: string;
  readonly status: ServiceStatus;
  readonly responseTimeMs: number;
}

export interface HealthResponse {
  readonly status: 'ok' | 'degraded';
  readonly service: string;
  readonly uptimeSeconds: number;
  readonly timestamp: string;
  readonly dependencies: readonly ServiceHealth[];
}

