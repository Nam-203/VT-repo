import { Module } from '@nestjs/common';
import { RefreshTokenController } from './common/refresh_token.controller';
import { RefreshTokenService } from './common/refresh_token.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RefreshToken } from '@libs/common';
@Module({
  imports: [TypeOrmModule.forFeature([RefreshToken])],
  controllers: [RefreshTokenController],
  providers: [RefreshTokenService],
})
export class RefreshTokenModule {}
