import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'node:crypto';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import {
  decryptSecret,
  Disable2faDto,
  EmailService,
  encryptSecret,
  ETokenType,
  ETwoFactorType,
  Generate2faSetupDto,
  OTP,
  RedisService,
  TokenService,
  TResult,
  TwoFactorSetup,
  Update2faDto,
  User,
  Verify2faLoginDto,
  Verify2faSetupDto,
} from '@libs/common';
import {
  ATTEMPT_SCOPE,
  OTP_TTL_SECONDS,
  PIN_PATTERN,
  TOTP_PATTERN,
  TWO_FACTOR_CHALLENGE_TTL_SECONDS,
} from '../common/auth.constants';
import { TokenPair, TwoFactorChallengeResult } from '../common/auth.types';
import { AuthVerificationService } from './auth-verification.service';
import { AuthSessionService } from './auth-session.service';

const RECOVERY_CODE_PATTERN = /^[A-F0-9]{4}-[A-F0-9]{4}$/i;

function hashRecoveryCode(code: string): string {
  return crypto
    .createHash('sha256')
    .update(code.trim().toUpperCase())
    .digest('hex');
}

function generateRecoveryCodesBatch(count = 10): {
  plainCodes: string[];
  hashedCodes: string[];
} {
  const plainCodes: string[] = [];
  const hashedCodes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
    plainCodes.push(formatted);
    hashedCodes.push(hashRecoveryCode(formatted));
  }
  return { plainCodes, hashedCodes };
}

@Injectable()
export class AuthTwoFactorService {
  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    private readonly tokenService: TokenService,
    private readonly emailService: EmailService,
    private readonly redisService: RedisService,
    private readonly verificationService: AuthVerificationService,
    private readonly sessionService: AuthSessionService
  ) {}

  async createTwoFactorLoginChallenge(
    user: User
  ): Promise<TwoFactorChallengeResult> {
    const challengeId: string = crypto.randomUUID();
    await this.redisService.setRedisVerifyData({
      token: user.id.toString(),
      userId: challengeId,
      tokenType: ETokenType.two_factor_login,
      hashedOtp: '',
      expiresIn: TWO_FACTOR_CHALLENGE_TTL_SECONDS,
    });
    return {
      requires2fa: true,
      challengeId,
      twoFactorType: user.twoFactorType,
    };
  }

  /**
   * Initiates 2FA setup (APP mode generates TOTP secret + QR; PIN mode sends email OTP).
   */
  async initiateTwoFactorSetup(dto: Generate2faSetupDto): Promise<TResult> {
    const { email, type } = dto;
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new BadRequestException('User not found');
    const { otp, hashedOtp } =
      await this.verificationService.generateOtpWithHash();
    if (type === ETwoFactorType.APP) {
      const totpSecret = authenticator.generateSecret();
      const otpAuthUrl = authenticator.keyuri(
        user.email,
        process.env.APP_NAME ?? 'NestMono',
        totpSecret
      );
      await this.redisService.setRedisVerifyData({
        token: totpSecret,
        userId: user.id.toString(),
        tokenType: ETokenType.two_factor_auth,
        hashedOtp,
        expiresIn: OTP_TTL_SECONDS,
      });
      const qrCodeDataUrl = await QRCode.toDataURL(otpAuthUrl);
      const qrCodeBase64 = qrCodeDataUrl.split('base64,')[1];
      await this.emailService.SendEMail(
        user.email,
        '2FA Setup Instructions',
        TwoFactorSetup(user.name, 'cid:qr-code', otpAuthUrl, otp),
        [
          {
            filename: 'qrcode.png',
            content: qrCodeBase64,
            encoding: 'base64',
            cid: 'qr-code',
          },
        ]
      );
      await this.verificationService.resetVerificationAttempts(
        ATTEMPT_SCOPE.twoFactorSetup,
        user.id
      );
      return {
        status: 'success',
        message: '2FA setup instructions sent to your email.',
        data: { setupUri: otpAuthUrl, qrCodeDataUrl },
      };
    }
    await this.redisService.setRedisVerifyData({
      token: ETwoFactorType.PIN,
      userId: user.id.toString(),
      tokenType: ETokenType.two_factor_auth,
      hashedOtp,
      expiresIn: OTP_TTL_SECONDS,
    });
    await this.emailService.SendEMail(
      user.email,
      'Verify your identity to enable PIN-based 2FA',
      OTP(user.name, otp)
    );
    return {
      status: 'success',
      message:
        'OTP sent to your email. Please verify to activate PIN-based 2FA.',
    };
  }

  /** Verifies the 2FA setup OTP + code and enables 2FA on the user account. */
  async confirmAndEnableTwoFactor(dto: Verify2faSetupDto): Promise<TResult> {
    const { email, twoFactorCode, otp, type } = dto;
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new BadRequestException('User not found');
    this.validateTwoFactorCodeFormat(type, twoFactorCode);
    const userId: string = user.id.toString();
    const setupData = await this.validateAndLoadTwoFactorSetup(
      userId,
      otp,
      type
    );
    const twoFactorSecret: string = await this.resolveTwoFactorSecret({
      userId,
      setupSecret: setupData.token,
      twoFactorCode,
      type,
    });
    const { plainCodes, hashedCodes } = generateRecoveryCodesBatch(10);
    await this.userRepository.update(user.id, {
      twoFactorSecret,
      isTwoFactorEnabled: true,
      twoFactorType: type,
      twoFactorRecoveryCodes: hashedCodes,
    });
    await this.redisService.deleteRedisVerifyData(
      userId,
      ETokenType.two_factor_auth
    );
    await this.verificationService.resetVerificationAttempts(
      ATTEMPT_SCOPE.twoFactorSetup,
      userId
    );
    return {
      status: 'success',
      message: '2FA enabled successfully',
      data: { recoveryCodes: plainCodes },
    };
  }

  /** Returns 2FA activation status and method for the authenticated user profile. */
  async getSecurityStatus(userId: string): Promise<{
    isTwoFactorEnabled: boolean;
    twoFactorType: ETwoFactorType | null;
  }> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: ['id', 'isTwoFactorEnabled', 'twoFactorType'],
    });
    return {
      isTwoFactorEnabled: Boolean(user?.isTwoFactorEnabled),
      twoFactorType: user?.twoFactorType ?? null,
    };
  }

  /** Regenerates 10 fresh one-time recovery codes for an account with 2FA enabled. */
  async regenerateRecoveryCodes(userId: string): Promise<TResult> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user || !user.isTwoFactorEnabled) {
      throw new BadRequestException('2FA must be enabled to generate recovery codes');
    }
    const { plainCodes, hashedCodes } = generateRecoveryCodesBatch(10);
    await this.userRepository.update(user.id, {
      twoFactorRecoveryCodes: hashedCodes,
    });
    return {
      status: 'success',
      message: 'Recovery codes regenerated. Save them safely.',
      data: { recoveryCodes: plainCodes },
    };
  }

  /** Verifies a 2FA code during login using the challenge issued after password login. */
  async verifyTwoFactorLogin(
    dto: Verify2faLoginDto,
    ipAddress: string,
    userAgent: string
  ): Promise<TokenPair> {
    const { challengeId, twoFactorCode } = dto;
    if (typeof challengeId !== 'string' || !challengeId) {
      throw new UnauthorizedException(
        '2FA challenge expired. Please log in again.'
      );
    }
    const user: User = await this.findUserByLoginChallenge(challengeId);
    const invalidateTwoFactorChallenge = () =>
      this.redisService.deleteRedisVerifyData(
        challengeId,
        ETokenType.two_factor_login
      );
    await this.verificationService.recordVerificationAttempt(
      ATTEMPT_SCOPE.twoFactorLogin,
      challengeId,
      invalidateTwoFactorChallenge
    );
    await this.validateTwoFactorLoginCode(user, twoFactorCode, challengeId);
    await invalidateTwoFactorChallenge();
    await this.verificationService.resetVerificationAttempts(
      ATTEMPT_SCOPE.twoFactorLogin,
      challengeId
    );
    return this.sessionService.createSessionTokens(user, ipAddress, userAgent);
  }

  /** Re-runs 2FA setup to switch type or rotate secret; cannot disable 2FA. */
  async updateTwoFactorSettings(dto: Update2faDto): Promise<TResult> {
    if (dto.isTwoFactorEnabled === false) {
      throw new BadRequestException('Use the disable-2FA flow to turn 2FA off');
    }
    await this.confirmAndEnableTwoFactor({
      email: dto.email,
      otp: dto.otp,
      twoFactorCode: dto.twoFactorCode,
      type: dto.type,
    });
    return { status: 'success', message: '2FA status updated successfully' };
  }

  /** Step 1 – Sends an email OTP to begin disabling 2FA. */
  async requestTwoFactorDisableOtp(email: string): Promise<TResult> {
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user?.isTwoFactorEnabled) {
      return {
        status: 'success',
        message: 'If 2FA is enabled on this account, an OTP has been sent.',
      };
    }
    const { otp, hashedOtp } =
      await this.verificationService.generateOtpWithHash();
    await this.redisService.setRedisVerifyData({
      token: '',
      userId: user.id.toString(),
      tokenType: ETokenType.disable_2fa,
      hashedOtp,
      expiresIn: OTP_TTL_SECONDS,
    });
    await this.verificationService.resetVerificationAttempts(
      ATTEMPT_SCOPE.disable2fa,
      user.id.toString()
    );
    await this.emailService.SendEMail(
      user.email,
      'Disable 2FA – verification code',
      OTP(user.name, otp)
    );
    return {
      status: 'success',
      message: 'If 2FA is enabled on this account, an OTP has been sent.',
    };
  }

  /** Step 2 – Verifies email OTP, disables 2FA, and revokes all user sessions. */
  async confirmAndDisableTwoFactor(dto: Disable2faDto): Promise<TResult> {
    const { email, otp } = dto;
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user || !user.isTwoFactorEnabled) {
      throw new BadRequestException(
        'Invalid request or 2FA is not enabled on this account'
      );
    }
    const userId: string = user.id.toString();
    const invalidateDisable2faOtp = () =>
      this.redisService.deleteRedisVerifyData(userId, ETokenType.disable_2fa);
    await this.verificationService.recordVerificationAttempt(
      ATTEMPT_SCOPE.disable2fa,
      userId,
      invalidateDisable2faOtp
    );
    const redisData = await this.redisService.getRedisVerifyData(
      userId,
      ETokenType.disable_2fa
    );
    if (!redisData) {
      throw new BadRequestException(
        'OTP expired or not found. Please request a new one.'
      );
    }
    const { valid: isOtpValid } = await this.tokenService.verifyPassword(
      otp,
      redisData.hashedOtp
    );
    if (!isOtpValid) {
      if (
        await this.verificationService.hasExceededMaxAttempts(
          ATTEMPT_SCOPE.disable2fa,
          userId
        )
      ) {
        await invalidateDisable2faOtp();
      }
      throw new BadRequestException('OTP is incorrect');
    }
    await this.userRepository.update(user.id, {
      isTwoFactorEnabled: false,
      twoFactorSecret: '',
      twoFactorType: null as unknown as ETwoFactorType,
      twoFactorRecoveryCodes: [],
    });
    await this.sessionService.revokeAllUserSessions(user.id);
    await invalidateDisable2faOtp();
    await this.verificationService.resetVerificationAttempts(
      ATTEMPT_SCOPE.disable2fa,
      userId
    );
    await this.emailService.SendEMail(
      user.email,
      'Security Alert: Two-Factor Authentication Disabled',
      `<p>Hello ${user.name},</p><p>Two-factor authentication has been successfully disabled on your account. If you did not perform this action, please secure your account immediately.</p>`
    );
    return { status: 'success', message: '2FA has been disabled successfully' };
  }

  private resolveInitiatedTwoFactorType(setupToken: string): ETwoFactorType {
    return setupToken === ETwoFactorType.PIN
      ? ETwoFactorType.PIN
      : ETwoFactorType.APP;
  }

  private validateTwoFactorCodeFormat(
    type: ETwoFactorType,
    code: string
  ): void {
    const isPin: boolean = type === ETwoFactorType.PIN;
    const pattern: RegExp = isPin ? PIN_PATTERN : TOTP_PATTERN;
    if (typeof code === 'string' && pattern.test(code)) return;
    throw new BadRequestException(
      isPin
        ? 'PIN must be 4 to 6 digits'
        : 'Authenticator code must be 6 digits'
    );
  }

  private async validateAndLoadTwoFactorSetup(
    userId: string,
    otp: string,
    type: ETwoFactorType
  ): Promise<{ token: string; hashedOtp: string }> {
    const invalidateTwoFactorSetup = () =>
      this.redisService.deleteRedisVerifyData(
        userId,
        ETokenType.two_factor_auth
      );
    await this.verificationService.recordVerificationAttempt(
      ATTEMPT_SCOPE.twoFactorSetup,
      userId,
      invalidateTwoFactorSetup
    );
    const setupData = await this.redisService.getRedisVerifyData(
      userId,
      ETokenType.two_factor_auth
    );
    if (!setupData) {
      throw new BadRequestException('2FA setup expired. Please restart setup.');
    }
    if (this.resolveInitiatedTwoFactorType(setupData.token) !== type) {
      throw new BadRequestException(
        '2FA type does not match the type this setup was started with'
      );
    }
    const { valid: isOtpValid } = await this.tokenService.verifyPassword(
      otp,
      setupData.hashedOtp
    );
    if (!isOtpValid) {
      await this.handleFailedTwoFactorSetup(
        userId,
        'OTP from email is incorrect'
      );
    }
    return setupData;
  }

  private async resolveTwoFactorSecret(params: {
    userId: string;
    setupSecret: string;
    twoFactorCode: string;
    type: ETwoFactorType;
  }): Promise<string> {
    const { userId, setupSecret, twoFactorCode, type } = params;
    if (type === ETwoFactorType.PIN) {
      return this.tokenService.generateHashPassword(twoFactorCode);
    }
    const isCodeValid: boolean = this.verificationService.verifyTotpCode(
      twoFactorCode,
      setupSecret
    );
    if (!isCodeValid) {
      await this.handleFailedTwoFactorSetup(
        userId,
        'Invalid authenticator code'
      );
    }
    return encryptSecret(setupSecret);
  }

  private async handleFailedTwoFactorSetup(
    userId: string,
    errorMessage: string
  ): Promise<never> {
    if (
      await this.verificationService.hasExceededMaxAttempts(
        ATTEMPT_SCOPE.twoFactorSetup,
        userId
      )
    ) {
      await this.redisService.deleteRedisVerifyData(
        userId,
        ETokenType.two_factor_auth
      );
    }
    throw new BadRequestException(errorMessage);
  }

  private async findUserByLoginChallenge(challengeId: string): Promise<User> {
    const challenge = await this.redisService.getRedisVerifyData(
      challengeId,
      ETokenType.two_factor_login
    );
    if (!challenge) {
      throw new UnauthorizedException(
        '2FA challenge expired. Please log in again.'
      );
    }
    const userId = challenge.token;
    if (!userId) {
      await this.redisService.deleteRedisVerifyData(
        challengeId,
        ETokenType.two_factor_login
      );
      throw new UnauthorizedException(
        '2FA challenge is no longer valid. Please log in again.'
      );
    }
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['roles', 'roles.permissions'],
    });
    if (user?.status && user.isTwoFactorEnabled) return user;
    await this.redisService.deleteRedisVerifyData(
      challengeId,
      ETokenType.two_factor_login
    );
    throw new UnauthorizedException(
      '2FA challenge is no longer valid. Please log in again.'
    );
  }

  private async validateTwoFactorLoginCode(
    user: User,
    twoFactorCode: string,
    challengeId: string
  ): Promise<void> {
    if (await this.isTwoFactorCodeValid(user, twoFactorCode)) return;
    if (
      await this.verificationService.hasExceededMaxAttempts(
        ATTEMPT_SCOPE.twoFactorLogin,
        challengeId
      )
    ) {
      await this.redisService.deleteRedisVerifyData(
        challengeId,
        ETokenType.two_factor_login
      );
    }
    throw new UnauthorizedException(
      user.twoFactorType === ETwoFactorType.APP
        ? 'Invalid authenticator code'
        : 'Incorrect PIN'
    );
  }

  private async isTwoFactorCodeValid(
    user: User,
    twoFactorCode: string
  ): Promise<boolean> {
    if (typeof twoFactorCode !== 'string' || !twoFactorCode.trim()) {
      return false;
    }
    const normalized = twoFactorCode.trim().toUpperCase();
    if (RECOVERY_CODE_PATTERN.test(normalized)) {
      const targetHash = hashRecoveryCode(normalized);
      const existing = Array.isArray(user.twoFactorRecoveryCodes)
        ? user.twoFactorRecoveryCodes
        : [];
      if (!existing.includes(targetHash)) return false;
      const remaining = existing.filter((h) => h !== targetHash);
      await this.userRepository.update(user.id, {
        twoFactorRecoveryCodes: remaining,
      });
      return true;
    }
    const isApp: boolean = user.twoFactorType === ETwoFactorType.APP;
    const pattern: RegExp = isApp ? TOTP_PATTERN : PIN_PATTERN;
    if (!pattern.test(normalized)) {
      return false;
    }
    if (isApp) {
      const plainSecret = decryptSecret(user.twoFactorSecret);
      return this.verificationService.verifyTotpCode(normalized, plainSecret);
    }
    if (!user.twoFactorSecret) return false;
    try {
      const { valid } = await this.tokenService.verifyPassword(
        normalized,
        user.twoFactorSecret
      );
      return valid;
    } catch {
      return false;
    }
  }
}
