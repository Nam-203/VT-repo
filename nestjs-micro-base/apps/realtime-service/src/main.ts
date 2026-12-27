import { AllRpcExceptionsFilter, initOTel } from '@libs/common';

initOTel('realtime-service');

import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app/app.module';
import { RedisIoAdapter } from './app/adapters/redis-io.adapter';

async function bootstrap(): Promise<void> {
  const tcpHost = process.env.REALTIME_SERVICE_BIND_HOST ?? '0.0.0.0';
  const tcpPort = parseInt(process.env.REALTIME_SERVICE_PORT ?? '3004', 10);
  const httpPort = parseInt(process.env.REALTIME_HTTP_PORT ?? '3003', 10);

  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  const redisIoAdapter = new RedisIoAdapter(app);
  try {
    await redisIoAdapter.connectToRedis();
  } catch (error) {
    Logger.warn(
      `Redis IO adapter could not connect at startup: ${
        error instanceof Error ? error.message : 'unknown'
      }`
    );
  }
  app.useWebSocketAdapter(redisIoAdapter);

  const ms = app.connectMicroservice<MicroserviceOptions>(
    {
      transport: Transport.TCP,
      options: { host: tcpHost, port: tcpPort },
    },
    { deferInitialization: true }
  );
  ms.useGlobalFilters(new AllRpcExceptionsFilter());

  app.useGlobalFilters(new AllRpcExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    })
  );

  await app.startAllMicroservices();
  await app.listen(httpPort, '0.0.0.0');

  Logger.log(`Realtime Service HTTP/WS listening on 0.0.0.0:${httpPort}`);
  Logger.log(`Realtime Service TCP listening on ${tcpHost}:${tcpPort}`);
}

bootstrap();
