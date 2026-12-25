import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'node:crypto';
import {
  AccountStatus,
  ChangePasswordSetNewDto,
  ChangePasswordVerifyOldDto,
  ChangePasswordVerifyOtpDto,
  EmailService,
  ETokenType,
  OTP,
  RedisService,
  resentForgotPassword,
  ResetPassword,
  ResetPasswordDto,
  TokenService,
  TResult,
  User,
  VerifyForgotPasswordDto,
} from '@libs/common';
import {
  ATTEMPT_SCOPE,
  CHANGE_PASSWORD_TOKEN_TTL_SECONDS,
  OTP_TTL_SECONDS,
} from '../common/auth.constants';
import { AuthVerificationService } from './auth-verification.service';
import { AuthSessionService } from './auth-session.service';

@Injectable()
export class AuthPasswordService {
  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    private readonly tokenService: TokenService,
    private readonly emailService: EmailService,
    private readonly redisService: RedisService,
    private readonly verificationService: AuthVerificationService,
    private readonly sessionService: AuthSessionService
  ) {}

  async requestPasswordReset(email: string): Promise<TResult> {
    const user = await this.userRepository.findOne({ where: { email } });
    if (user) {
      await this.sendPasswordResetEmail(user);
    }
    return {
      status: 'success',
      message: 'If the email exists, an OTP has been sent.',
    };
  }

  async verifyPasswordResetOtp(dto: VerifyForgotPasswordDto): Promise<TResult> {
    const { token, otp, email } = dto;
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new BadRequestException('User not found');
    await this.validatePasswordResetCredentials(user.id.toString(), token, otp);
    return {
      status: 'success',
      message: 'OTP verified successfully',
      data: user.email,
    };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<TResult> {
    const { email, password, comfirmPassword, token, otp } = dto;
    if (password !== comfirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new BadRequestException('User not found');
    const userId: string = user.id.toString();
    await this.validatePasswordResetCredentials(userId, token, otp);
    user.password = await this.tokenService.generateHashPassword(password);
    await this.userRepository.save(user);
    await this.redisService.deleteRedisVerifyData(
      userId,
      ETokenType.reset_password
    );
    await this.verificationService.resetVerificationAttempts(
      ATTEMPT_SCOPE.resetPassword,
      userId
    );
    await this.sessionService.revokeAllUserSessions(user.id);
    return { status: 'success', message: 'Password changed successfully' };
  }

  async resendPasswordResetOtp(dto: resentForgotPassword): Promise<TResult> {
    const { email } = dto;
    const user = await this.userRepository.findOne({ where: { email } });
    if (user) {
      await this.sendPasswordResetEmail(user);
    }
    return {
      status: 'success',
      message: 'If the email exists, an OTP has been sent.',
    };
  }

  /** Step 1: Verify current password and send OTP to registered email. */
  async verifyCurrentPasswordAndSendOtp(
    dto: ChangePasswordVerifyOldDto
  ): Promise<TResult> {
    const { email, oldPassword } = dto;
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new BadRequestException('User not found');
    const { valid: isCurrentPasswordValid } =
      await this.tokenService.verifyPassword(oldPassword, user.password);
    if (!isCurrentPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    const { otp, hashedOtp } =
      await this.verificationService.generateOtpWithHash();
    await this.redisService.setRedisVerifyData({
      token: '',
      userId: user.id.toString(),
      tokenType: ETokenType.change_password,
      hashedOtp,
      expiresIn: OTP_TTL_SECONDS,
    });
    await this.verificationService.resetVerificationAttempts(
      ATTEMPT_SCOPE.changePassword,
      user.id.toString()
    );
    await this.emailService.SendEMail(
      user.email,
      'OTP for password change',
      OTP(user.name, otp)
    );
    return {
      status: 'success',
      message: 'OTP sent to your email. Please verify to proceed.',
    };
  }

  /** Step 2: Verify OTP and issue a short-lived change-password token in Redis. */
  async verifyPasswordChangeOtp(
    dto: ChangePasswordVerifyOtpDto
  ): Promise<TResult> {
    const { email, otp } = dto;
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new BadRequestException('User not found');
    const userId: string = user.id.toString();
    const invalidateChangePasswordOtp = () =>
      this.redisService.deleteRedisVerifyData(
        userId,
        ETokenType.change_password
      );
    await this.verificationService.recordVerificationAttempt(
      ATTEMPT_SCOPE.changePassword,
      userId,
      invalidateChangePasswordOtp
    );
    const otpData = await this.redisService.getRedisVerifyData(
      userId,
      ETokenType.change_password
    );
    if (!otpData) throw new BadRequestException('OTP expired or not found');
    const { valid: isOtpValid } = await this.tokenService.verifyPassword(
      otp,
      otpData.hashedOtp
    );
    if (!isOtpValid) {
      if (
        await this.verificationService.hasExceededMaxAttempts(
          ATTEMPT_SCOPE.changePassword,
          userId
        )
      ) {
        await invalidateChangePasswordOtp();
      }
      throw new BadRequestException('OTP is incorrect');
    }
    await this.verificationService.resetVerificationAttempts(
      ATTEMPT_SCOPE.changePassword,
      userId
    );
    const changePasswordToken = crypto.randomBytes(32).toString('hex');
    const hashedChangePasswordToken =
      await this.tokenService.generateHashPassword(changePasswordToken);
    await this.redisService.setRedisVerifyData({
      token: hashedChangePasswordToken,
      userId: user.id.toString(),
      tokenType: ETokenType.change_password,
      hashedOtp: '',
      expiresIn: CHANGE_PASSWORD_TOKEN_TTL_SECONDS,
    });
    return {
      status: 'success',
      message: 'OTP verified. Use the token to set your new password.',
      data: { changePasswordToken },
    };
  }

  /** Step 3: Validate change-password token and save the new password. */
  async setNewPassword(dto: ChangePasswordSetNewDto): Promise<TResult> {
    const { email, changePasswordToken, newPassword, confirmNewPassword } = dto;
    if (newPassword !== confirmNewPassword) {
      throw new BadRequestException('Passwords do not match');
    }
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new BadRequestException('User not found');
    const tokenData = await this.redisService.getRedisVerifyData(
      user.id.toString(),
      ETokenType.change_password
    );
    if (!tokenData) throw new BadRequestException('Token expired or not found');
    const { valid: isTokenValid } = await this.tokenService.verifyPassword(
      changePasswordToken,
      tokenData.token
    );
    if (!isTokenValid) {
      throw new BadRequestException('Invalid change-password token');
    }
    user.password = await this.tokenService.generateHashPassword(newPassword);
    await this.userRepository.save(user);
    await this.sessionService.revokeAllUserSessions(user.id);
    await this.redisService.deleteRedisVerifyData(
      user.id.toString(),
      ETokenType.change_password
    );
    return { status: 'success', message: 'Password updated successfully' };
  }

  /** Direct authenticated password change (Phase 2 FE settings form). */
  async changePasswordDirect(input: {
    userId: string;
    currentPassword: string;
    newPassword: string;
    comfirmPassword: string;
  }): Promise<TResult> {
    if (input.newPassword !== input.comfirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }
    const user = await this.userRepository.findOne({ where: { id: input.userId } });
    if (!user) throw new BadRequestException('User not found');

    const { valid } = await this.tokenService.verifyPassword(
      input.currentPassword,
      user.password
    );
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    user.password = await this.tokenService.generateHashPassword(input.newPassword);
    await this.userRepository.save(user);
    await this.sessionService.revokeAllUserSessions(user.id);
    return { status: 'success', message: 'Password updated successfully' };
  }

  /** Soft-deletes an account after password verification and revokes all sessions. */
  async deleteAccountDirect(input: {
    userId: string;
    password: string;
  }): Promise<TResult> {
    const user = await this.userRepository.findOne({ where: { id: input.userId } });
    if (!user) throw new BadRequestException('User not found');

    const { valid } = await this.tokenService.verifyPassword(
      input.password,
      user.password
    );
    if (!valid) {
      throw new UnauthorizedException('Password is incorrect');
    }

    await this.userRepository.update(user.id, {
      status: false,
      accountStatus: AccountStatus.DELETED,
      statusReason: 'User requested deletion',
    });
    await this.userRepository.softDelete(user.id);
    await this.sessionService.revokeAllUserSessions(user.id);
    return { status: 'success', message: 'Account deleted successfully' };
  }

  private async sendPasswordResetEmail(user: User): Promise<void> {
    const { otp, hashedOtp } =
      await this.verificationService.generateOtpWithHash();
    const { rawResetToken, hashedResetToken } =
      await this.verificationService.generatePasswordResetToken();
    const frontendBase = (
      process.env.FRONTEND_URL ?? 'http://localhost:3100'
    ).replace(/\/$/, '');
    const resetUrl = `${frontendBase}/forgot-password?token=${rawResetToken}&email=${encodeURIComponent(user.email)}`;
    await this.redisService.setRedisVerifyData({
      token: hashedResetToken,
      userId: user.id.toString(),
      tokenType: ETokenType.reset_password,
      hashedOtp,
      expiresIn: OTP_TTL_SECONDS,
    });
    await this.verificationService.resetVerificationAttempts(
      ATTEMPT_SCOPE.resetPassword,
      user.id.toString()
    );
    await this.emailService.SendEMail(
      user.email,
      'OTP change password for verification',
      ResetPassword(user.name, resetUrl, otp)
    );
  }

  private async validatePasswordResetCredentials(
    userId: string,
    token: string,
    otp: string
  ): Promise<void> {
    if (typeof token !== 'string' || typeof otp !== 'string') {
      throw new BadRequestException('Token and OTP are required');
    }
    const invalidateResetPasswordData = () =>
      this.redisService.deleteRedisVerifyData(
        userId,
        ETokenType.reset_password
      );
    await this.verificationService.recordVerificationAttempt(
      ATTEMPT_SCOPE.resetPassword,
      userId,
      invalidateResetPasswordData
    );
    const verifyData = await this.redisService.getRedisVerifyData(
      userId,
      ETokenType.reset_password
    );
    if (!verifyData?.hashedOtp || !verifyData.token) {
      throw new BadRequestException('OTP expired or not found');
    }
    const [otpResult, tokenResult] = await Promise.all([
      this.tokenService.verifyPassword(otp, verifyData.hashedOtp),
      this.tokenService.verifyPassword(token, verifyData.token),
    ]);
    if (otpResult.valid && tokenResult.valid) return;
    if (
      await this.verificationService.hasExceededMaxAttempts(
        ATTEMPT_SCOPE.resetPassword,
        userId
      )
    ) {
      await invalidateResetPasswordData();
    }
    throw new BadRequestException('OTP or token is incorrect');
  }
}
