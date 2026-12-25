import {
  initOTel,
  AllExceptionsFilter,
  ApiResponseInterceptor,
} from '@libs/common';

// Initialize OpenTelemetry before importing/starting app framework
initOTel('api-gateway');

import {
  ClassSerializerInterceptor,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app/app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.enableShutdownHooks();
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const configuredOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (isProd && configuredOrigins.length === 0) {
    Logger.warn(
      'CORS_ORIGINS is not configured in production; cross-origin requests will be rejected.'
    );
  }
  app.enableCors({
    origin: configuredOrigins.length > 0 ? configuredOrigins : !isProd,
    credentials: true,
  });

  app.use(cookieParser());
  app.useGlobalInterceptors(new ApiResponseInterceptor());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    })
  );

  const globalPrefix = 'api/v1';
  app.setGlobalPrefix(globalPrefix, {
    exclude: ['api-docs', 'metrics'],
  });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  const port = parseInt(process.env.PORT ?? '3000', 10);
  if (!isProd) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle(process.env.APP_NAME ?? 'NestJS Microservice Base API')
      .setDescription('Production-ready NestJS Nx Microservices Base')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig, {
      ignoreGlobalPrefix: false,
    });
    SwaggerModule.setup('api-docs', app, document);
    Logger.log(`Swagger is running on: http://localhost:${port}/api-docs`);
  }

  await app.listen(port, '0.0.0.0');
  Logger.log(
    `API Gateway is running on: http://localhost:${port}/${globalPrefix}`
  );
}

bootstrap();
