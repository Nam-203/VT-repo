import {
  BadRequestException,
  Controller,
  UnauthorizedException,
  UseFilters,
} from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AUTH_EXTRA_PATTERNS } from '@libs/contracts';
import {
  AllRpcExceptionsFilter,
  ChangePasswordSetNewDto,
  ChangePasswordVerifyOldDto,
  ChangePasswordVerifyOtpDto,
  CreateUserDto,
  Disable2faDto,
  Generate2faSetupDto,
  LoginDto,
  LogoutAllDevicesPayload,
  LogoutByDevicePayload,
  LogoutUserPayload,
  MESSAGEPATTERN,
  RefreshTokenPayload,
  resentForgotPassword,
  ResetPasswordDto,
  Update2faDto,
  Verify2faLoginDto,
  Verify2faSetupDto,
  VerifyForgotPasswordDto,
  VerifyOtpDto,
} from '@libs/common';
import { AuthService } from '../services/auth.service';
import { AuthSessionService } from '../services/auth-session.service';
import { AuthPasswordService } from '../services/auth-password.service';
import { AuthTwoFactorService } from '../services/auth-two-factor.service';
import { TokenPair, TwoFactorChallengeResult } from './auth.types';

interface LoginPayload extends LoginDto {
  ipAddress: string;
  userAgent: string;
}

interface Verify2faLoginPayload extends Verify2faLoginDto {
  ipAddress: string;
  userAgent: string;
}

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly authSessionService: AuthSessionService,
    private readonly authPasswordService: AuthPasswordService,
    private readonly authTwoFactorService: AuthTwoFactorService
  ) {}

  @MessagePattern(MESSAGEPATTERN.AUTH.CREATE_USER)
  async registerUser(@Payload() createUserDto: CreateUserDto) {
    return await this.authService.registerUser(createUserDto);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.LOGIN_USER)
  async loginUser(
    @Payload() payload: LoginPayload
  ): Promise<TokenPair | TwoFactorChallengeResult> {
    const { identifier, password, ipAddress, userAgent } = payload;
    if (!identifier || !password) {
      throw new BadRequestException('Invalid email or password');
    }
    const user = await this.authService.validateLoginCredentials(
      identifier,
      password
    );
    if (!user) throw new UnauthorizedException('Invalid credentials');
    return this.authService.loginUser(user, ipAddress, userAgent);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.VERIFY_OTP)
  async verifyAccountActivationOtp(@Payload() verifyOtpDto: VerifyOtpDto) {
    const { otp, email } = verifyOtpDto;
    return await this.authService.verifyAccountActivationOtp(otp, email);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.RESEND_OTP)
  async resendAccountActivationOtp(@Payload() payload: { email: string }) {
    if (!payload.email) throw new BadRequestException('Email is required');
    return await this.authService.resendAccountActivationOtp(payload.email);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.FORGOT_PASSWORD)
  async requestPasswordReset(@Payload() email: string) {
    if (!email) throw new BadRequestException('Email is required');
    return await this.authPasswordService.requestPasswordReset(email);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.VERIFY_FORGOT_PASSWORD)
  async verifyPasswordResetOtp(
    @Payload() verifyForgotPasswordDto: VerifyForgotPasswordDto
  ) {
    return await this.authPasswordService.verifyPasswordResetOtp(
      verifyForgotPasswordDto
    );
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.RESET_PASSWORD)
  async resetPassword(@Payload() resetPasswordDto: ResetPasswordDto) {
    const { email, password, comfirmPassword, token, otp } = resetPasswordDto;
    if (!email || !password || !comfirmPassword || !token || !otp) {
      throw new BadRequestException('All fields are required');
    }
    return await this.authPasswordService.resetPassword(resetPasswordDto);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.RESEND_OTP_FORGOT_PASSWORD)
  async resendPasswordResetOtp(
    @Payload() resentForgotPasswordPayload: resentForgotPassword
  ) {
    if (!resentForgotPasswordPayload.email) {
      throw new BadRequestException('Email is required');
    }
    return await this.authPasswordService.resendPasswordResetOtp(
      resentForgotPasswordPayload
    );
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.NEW_ACCESS_TOKEN)
  async rotateAccessToken(@Payload() payload: RefreshTokenPayload) {
    if (!payload?.refreshToken) {
      throw new BadRequestException('Refresh token is required');
    }
    return await this.authSessionService.rotateAccessToken(payload);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.REFRESH_TOKEN)
  async rotateRefreshToken(@Payload() payload: RefreshTokenPayload) {
    if (!payload?.refreshToken) {
      throw new BadRequestException('Refresh token is required');
    }
    return await this.authSessionService.rotateRefreshToken(payload);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.LOGOUT_USER)
  async logoutCurrentSession(@Payload() payload: LogoutUserPayload) {
    if (!payload?.refreshToken || !payload?.userId) {
      throw new BadRequestException('Refresh token and user ID are required');
    }
    return await this.authSessionService.logoutCurrentSession(payload);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.LOGOUT_ALL_DEVICES)
  async logoutAllDevices(@Payload() payload: LogoutAllDevicesPayload) {
    if (!payload?.userId) {
      throw new BadRequestException('User ID is required');
    }
    return await this.authSessionService.logoutAllDevices(payload);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.LOGOUT_BY_DEVICE)
  async logoutDeviceSession(@Payload() payload: LogoutByDevicePayload) {
    if (!payload?.userId || !payload?.tokenId) {
      throw new BadRequestException('User ID and token ID are required');
    }
    return await this.authSessionService.logoutDeviceSession(payload);
  }

  // ─── 3-Step Change Password ────────────────────────────────────────────────

  @MessagePattern(MESSAGEPATTERN.AUTH.CHANGE_PASSWORD_VERIFY_OLD)
  async verifyCurrentPasswordAndSendOtp(
    @Payload() dto: ChangePasswordVerifyOldDto
  ) {
    return await this.authPasswordService.verifyCurrentPasswordAndSendOtp(dto);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.CHANGE_PASSWORD_VERIFY_OTP)
  async verifyPasswordChangeOtp(@Payload() dto: ChangePasswordVerifyOtpDto) {
    return await this.authPasswordService.verifyPasswordChangeOtp(dto);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.CHANGE_PASSWORD_SET_NEW)
  async setNewPassword(@Payload() dto: ChangePasswordSetNewDto) {
    return await this.authPasswordService.setNewPassword(dto);
  }

  // ─── Two-Factor Authentication ─────────────────────────────────────────────

  @MessagePattern(MESSAGEPATTERN.AUTH.GENERATE_2FA_SECRET)
  async initiateTwoFactorSetup(@Payload() dto: Generate2faSetupDto) {
    if (!dto.email || !dto.type) {
      throw new BadRequestException('Email and type are required');
    }
    return await this.authTwoFactorService.initiateTwoFactorSetup(dto);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.VERIFY_2FA_SETUP)
  async confirmAndEnableTwoFactor(@Payload() dto: Verify2faSetupDto) {
    if (!dto.email || !dto.otp || !dto.twoFactorCode || !dto.type) {
      throw new BadRequestException(
        'Email, OTP, 2FA code and type are required'
      );
    }
    return await this.authTwoFactorService.confirmAndEnableTwoFactor(dto);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.VERIFY_2FA_LOGIN)
  async verifyTwoFactorLogin(
    @Payload() payload: Verify2faLoginPayload
  ): Promise<TokenPair> {
    const { ipAddress, userAgent, ...dto } = payload;
    if (!dto.challengeId || !dto.twoFactorCode) {
      throw new BadRequestException('Challenge ID and 2FA code are required');
    }
    return await this.authTwoFactorService.verifyTwoFactorLogin(
      dto,
      ipAddress,
      userAgent
    );
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.UPDATE_2FA)
  async updateTwoFactorSettings(@Payload() dto: Update2faDto) {
    return await this.authTwoFactorService.updateTwoFactorSettings(dto);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.REQUEST_DISABLE_2FA)
  async requestTwoFactorDisableOtp(@Payload() email: string) {
    if (!email) throw new BadRequestException('Email is required');
    return await this.authTwoFactorService.requestTwoFactorDisableOtp(email);
  }

  @MessagePattern(MESSAGEPATTERN.AUTH.CONFIRM_DISABLE_2FA)
  async confirmAndDisableTwoFactor(@Payload() dto: Disable2faDto) {
    if (!dto.email || !dto.otp) {
      throw new BadRequestException('Email and OTP are required');
    }
    return await this.authTwoFactorService.confirmAndDisableTwoFactor(dto);
  }

  @MessagePattern(AUTH_EXTRA_PATTERNS.CHANGE_PASSWORD_DIRECT)
  async changePasswordDirect(
    @Payload()
    payload: {
      userId: string;
      currentPassword: string;
      newPassword: string;
      comfirmPassword: string;
    }
  ) {
    return this.authPasswordService.changePasswordDirect(payload);
  }

  @MessagePattern(AUTH_EXTRA_PATTERNS.DELETE_ACCOUNT_DIRECT)
  async deleteAccountDirect(
    @Payload() payload: { userId: string; password: string }
  ) {
    return this.authPasswordService.deleteAccountDirect(payload);
  }

  @MessagePattern(AUTH_EXTRA_PATTERNS.SESSIONS_LIST)
  async listActiveSessions(
    @Payload() payload: { userId: string; currentFamilyId?: string }
  ) {
    if (!payload?.userId) throw new BadRequestException('User ID is required');
    return this.authSessionService.listActiveSessions(
      payload.userId,
      payload.currentFamilyId
    );
  }

  @MessagePattern(AUTH_EXTRA_PATTERNS.OAUTH_LOGIN)
  async oauthLogin(
    @Payload()
    payload: {
      email: string;
      name?: string;
      avatar?: string;
      ipAddress: string;
      userAgent: string;
    }
  ): Promise<TokenPair> {
    return this.authService.oauthLogin(payload);
  }

  @MessagePattern(AUTH_EXTRA_PATTERNS.REGENERATE_RECOVERY_CODES)
  async regenerateRecoveryCodes(@Payload() payload: { userId: string }) {
    if (!payload?.userId) throw new BadRequestException('User ID is required');
    return this.authTwoFactorService.regenerateRecoveryCodes(payload.userId);
  }

  @MessagePattern(AUTH_EXTRA_PATTERNS.SECURITY_STATUS)
  async getSecurityStatus(@Payload() payload: { userId: string }) {
    if (!payload?.userId) throw new BadRequestException('User ID is required');
    return this.authTwoFactorService.getSecurityStatus(payload.userId);
  }
}
