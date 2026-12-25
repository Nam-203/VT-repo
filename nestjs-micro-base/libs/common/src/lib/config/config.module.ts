import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './env.validation';

const environment = process.env.NODE_ENV ?? 'development';

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [`.env.${environment}`, '.env'],
      validate: validateEnv,
    }),
  ],
  exports: [ConfigModule],
})
export class ConfigurationModule {}
