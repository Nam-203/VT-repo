import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { RefreshToken } from '@libs/common';

const REVOKED_RETENTION_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class RefreshTokenService {
  private readonly logger = new Logger(RefreshTokenService.name);

  constructor(
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>
  ) {}

  /**
   * Daily cleanup job removing expired refresh tokens and revoked tokens
   * older than the retention window to keep the table compact.
   */
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async cleanupExpiredAndRevokedTokens(): Promise<number> {
    const now = new Date();
    const revokedCutoff = new Date(
      now.getTime() - REVOKED_RETENTION_DAYS * MS_PER_DAY
    );
    const result = await this.refreshTokenRepository.delete([
      { expiresAt: LessThan(now) },
      { revoked: true, updatedAt: LessThan(revokedCutoff) },
    ]);
    const deletedCount = result.affected ?? 0;
    if (deletedCount > 0) {
      this.logger.log(
        `Cleaned up ${deletedCount} expired or stale revoked refresh tokens`
      );
    }
    return deletedCount;
  }
}
