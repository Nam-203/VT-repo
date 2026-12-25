import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { RedisService, TokenService } from '@libs/common';
import * as crypto from 'node:crypto';
import * as otpGenerator from 'otp-generator';
import { authenticator } from 'otplib';
import {
  ATTEMPT_WINDOW_SECONDS,
  MAX_VERIFY_ATTEMPTS,
} from '../common/auth.constants';
import { AttemptScope } from '../common/auth.types';

@Injectable()
export class AuthVerificationService {
  constructor(
    private readonly redisService: RedisService,
    private readonly tokenService: TokenService
  ) {}

  async generateOtpWithHash(): Promise<{ otp: string; hashedOtp: string }> {
    const otp = otpGenerator.generate(6, {
      upperCaseAlphabets: false,
      lowerCaseAlphabets: false,
      specialChars: false,
    });
    const hashedOtp = await this.tokenService.generateHashPassword(otp);
    return { otp, hashedOtp };
  }

  async generatePasswordResetToken(): Promise<{
    rawResetToken: string;
    hashedResetToken: string;
  }> {
    const randomBytes = crypto.randomBytes(32).toString('hex');
    const rawResetToken = crypto
      .createHash('sha256')
      .update(randomBytes)
      .digest('hex');
    const hashedResetToken = await this.tokenService.generateHashPassword(
      rawResetToken
    );
    return { rawResetToken, hashedResetToken };
  }

  /**
   * Increments the verification attempt counter in Redis atomically and
   * rejects with 429 once the limit is exceeded.
   */
  async recordVerificationAttempt(
    scope: AttemptScope,
    identifier: string,
    onAttemptsExhausted?: () => Promise<void>
  ): Promise<void> {
    const attemptCount: number = await this.redisService.incrementCounter(
      this.buildAttemptKey(scope, identifier),
      ATTEMPT_WINDOW_SECONDS
    );
    if (attemptCount <= MAX_VERIFY_ATTEMPTS) return;
    await onAttemptsExhausted?.();
    await this.resetVerificationAttempts(scope, identifier);
    throw new HttpException(
      'Too many failed attempts. Please request a new code.',
      HttpStatus.TOO_MANY_REQUESTS
    );
  }

  /** Safely verifies a TOTP code without throwing unhandled 500 on corrupted/empty secrets. */
  verifyTotpCode(code: string, secret: string): boolean {
    if (!secret || typeof secret !== 'string') return false;
    try {
      return authenticator.verify({ token: code, secret });
    } catch {
      return false;
    }
  }

  async hasExceededMaxAttempts(
    scope: AttemptScope,
    identifier: string
  ): Promise<boolean> {
    const attemptCount: number = await this.redisService.getCounter(
      this.buildAttemptKey(scope, identifier)
    );
    return attemptCount >= MAX_VERIFY_ATTEMPTS;
  }

  async resetVerificationAttempts(
    scope: AttemptScope,
    identifier: string
  ): Promise<void> {
    await this.redisService.deleteKey(this.buildAttemptKey(scope, identifier));
  }

  private buildAttemptKey(scope: AttemptScope, identifier: string): string {
    return `attempts:${scope}:${identifier}`;
  }
}
