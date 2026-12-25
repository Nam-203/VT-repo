import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import {
  ApiResponseInterceptor,
  DatabaseModule,
  EmailModule,
  EmailService,
  jwtConfig,
  KafkaClientModule,
  MetricsModule,
  MongoDatabaseModule,
  Permission,
  RedisModule,
  RefreshToken,
  Role,
  TokenService,
  User,
} from '@libs/common';
import { RoleModule } from './role/role.module';
import { PermissionModule } from './permission/permission.module';
import { RefreshTokenModule } from './refresh_token/refresh_token.module';
import { AuthModule } from './auth/auth.module';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { UserCleanupService } from './utils/UserCleanupService.service';
import { BloomFilterModule } from './utils/bloom-filter.module';
import { AdminModule } from './admin/admin.module';
import { PasskeysModule } from './passkeys/passkeys.module';
@Module({
  imports: [
    ConfigModule.forRoot(),
    DatabaseModule,
    MongoDatabaseModule,
    TypeOrmModule.forFeature([User, Role, Permission, RefreshToken]),
    JwtModule.registerAsync(jwtConfig),
    ScheduleModule.forRoot(),
    RedisModule,
    RoleModule,
    EmailModule,
    AuthModule,
    AdminModule,
    PasskeysModule,
    KafkaClientModule.register('auth-service'),
    PermissionModule,
    RefreshTokenModule,
    BloomFilterModule,
    MetricsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    ApiResponseInterceptor,
    TokenService,
    EmailService,
    UserCleanupService,
  ],

  exports: [AppService],
})
export class AppModule {}
