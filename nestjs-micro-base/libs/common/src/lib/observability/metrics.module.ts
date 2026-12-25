import { Controller, Get, Module, Res } from '@nestjs/common';
import { Response } from 'express';
import { collectDefaultMetrics, Counter, Histogram, register } from 'prom-client';
import { Public } from '../decorators/index';

if (!register.getSingleMetric('process_cpu_user_seconds_total')) {
  collectDefaultMetrics({ register });
}

function getOrCreateCounter(name: string, help: string): Counter<string> {
  const existing = register.getSingleMetric(name);
  if (existing instanceof Counter) return existing;
  return new Counter({ name, help, registers: [register] });
}

function getOrCreateHistogram(
  name: string,
  help: string,
  buckets: number[]
): Histogram<string> {
  const existing = register.getSingleMetric(name);
  if (existing instanceof Histogram) return existing;
  return new Histogram({ name, help, buckets, registers: [register] });
}

export const HTTP_REQUESTS_TOTAL = 'PROM_METRIC_HTTP_REQUESTS_TOTAL';
export const USER_REGISTERED_TOTAL = 'PROM_METRIC_USER_REGISTERED_TOTAL';
export const HTTP_REQUEST_DURATION_SECONDS =
  'PROM_METRIC_HTTP_REQUEST_DURATION_SECONDS';

@Controller('metrics')
export class PublicPrometheusController {
  @Public()
  @Get()
  async index(@Res() response: Response): Promise<void> {
    response.setHeader('Content-Type', register.contentType);
    response.send(await register.metrics());
  }
}

@Module({
  controllers: [PublicPrometheusController],
  providers: [
    {
      provide: HTTP_REQUESTS_TOTAL,
      useFactory: () =>
        getOrCreateCounter('http_requests_total', 'Total HTTP requests'),
    },
    {
      provide: USER_REGISTERED_TOTAL,
      useFactory: () =>
        getOrCreateCounter('user_registered_total', 'Total registered users'),
    },
    {
      provide: HTTP_REQUEST_DURATION_SECONDS,
      useFactory: () =>
        getOrCreateHistogram(
          'http_request_duration_seconds',
          'HTTP request duration',
          [0.1, 0.5, 1, 2, 5]
        ),
    },
  ],
  exports: [
    HTTP_REQUESTS_TOTAL,
    USER_REGISTERED_TOTAL,
    HTTP_REQUEST_DURATION_SECONDS,
  ],
})
export class MetricsModule {}
