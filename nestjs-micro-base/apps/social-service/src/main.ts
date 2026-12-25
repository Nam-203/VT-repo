import {
  AllRpcExceptionsFilter,
  ApiResponseInterceptor,
  initOTel,
} from '@libs/common';

initOTel('social-service');

import {
  ClassSerializerInterceptor,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app/app.module';

async function bootstrap(): Promise<void> {
  const tcpHost = process.env.SOCIAL_SERVICE_BIND_HOST ?? '0.0.0.0';
  const tcpPort = parseInt(process.env.SOCIAL_SERVICE_PORT ?? '3002', 10);
  const httpPort = parseInt(process.env.SOCIAL_HTTP_PORT ?? '3102', 10);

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

  app.useGlobalInterceptors(
    new ApiResponseInterceptor(),
    new ClassSerializerInterceptor(app.get(Reflector))
  );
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

  Logger.log(`Social Service TCP listening on ${tcpHost}:${tcpPort}`);
  Logger.log(`Social Service HTTP/metrics listening on 0.0.0.0:${httpPort}`);
}

bootstrap();
