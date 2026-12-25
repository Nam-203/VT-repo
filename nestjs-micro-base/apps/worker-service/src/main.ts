import { initOTel } from '@libs/common';

initOTel('worker-service');

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app/app.module';

async function bootstrap(): Promise<void> {
  const httpPort = parseInt(process.env.WORKER_HTTP_PORT ?? '3105', 10);
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  await app.listen(httpPort, '0.0.0.0');
  Logger.log(`Worker Service HTTP/metrics listening on 0.0.0.0:${httpPort}`);
}

bootstrap();
