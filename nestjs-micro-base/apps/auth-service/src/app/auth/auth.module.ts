// apps/auth-service/src/app/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ConfigurationModule,
  DatabaseModule,
  EmailModule,
  EmailService,
  jwtConfig,
  KafkaClientModule,
  KafkaService,
  Permission,
  RedisModule,
  RefreshToken,
  Role,
  throttlerConfig,
  TokenService,
  User,
} from '@libs/common';
import { BloomFilterModule } from '../utils/bloom-filter.module';
import { AuthController } from './common/auth.controller';
import { AuthService } from './services/auth.service';
import { AuthSessionService } from './services/auth-session.service';
import { AuthPasswordService } from './services/auth-password.service';
import { AuthTwoFactorService } from './services/auth-two-factor.service';
import { AuthVerificationService } from './services/auth-verification.service';

@Module({
  imports: [
    JwtModule.registerAsync(jwtConfig),
    ThrottlerModule.forRoot(throttlerConfig),
    DatabaseModule,
    TypeOrmModule.forFeature([User, Role, Permission, RefreshToken]),
    EmailModule,
    ConfigurationModule,
    RedisModule,
    BloomFilterModule,
    KafkaClientModule.register('auth-service'),
  ],
  controllers: [AuthController],
  providers: [
    AuthVerificationService,
    AuthSessionService,
    AuthPasswordService,
    AuthTwoFactorService,
    AuthService,
    TokenService,
    EmailService,
    KafkaService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
  exports: [
    AuthService,
    AuthSessionService,
    AuthPasswordService,
    AuthTwoFactorService,
  ],
})
export class AuthModule {}
