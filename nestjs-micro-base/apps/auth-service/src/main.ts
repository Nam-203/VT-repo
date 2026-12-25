import {
  initOTel,
  AllRpcExceptionsFilter,
  ApiResponseInterceptor,
} from '@libs/common';

initOTel('auth-service');

import {
  ClassSerializerInterceptor,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app/app.module';

async function bootstrap(): Promise<void> {
  const tcpHost = process.env.AUTH_SERVICE_BIND_HOST ?? '0.0.0.0';
  const tcpPort = parseInt(process.env.AUTH_SERVICE_PORT ?? '3001', 10);
  const httpPort = parseInt(process.env.AUTH_HTTP_PORT ?? '3101', 10);

  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  const ms = app.connectMicroservice<MicroserviceOptions>(
    {
      transport: Transport.TCP,
      options: { host: tcpHost, port: tcpPort },
    },
    { deferInitialization: true }
  );
  ms.useGlobalFilters(new AllRpcExceptionsFilter());

  app.useGlobalInterceptors(new ApiResponseInterceptor());
  app.useGlobalFilters(new AllRpcExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })
  );
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  await app.startAllMicroservices();
  await app.listen(httpPort, '0.0.0.0');

  Logger.log(`Auth Service TCP listening on ${tcpHost}:${tcpPort}`);
  Logger.log(`Auth Service HTTP/metrics listening on 0.0.0.0:${httpPort}`);
}

bootstrap();
