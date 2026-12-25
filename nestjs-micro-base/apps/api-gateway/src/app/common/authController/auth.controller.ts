import {
  CreateUserDto,
  Disable2faDto,
  LoginDto,
  MESSAGEPATTERN,
  Public,
  VerifyOtpDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  VerifyForgotPasswordDto,
  resentForgotPassword,
  RefreshTokenDto,
  NewAccessTokenDto,
  ClientService,
  Verify2faSetupDto,
  Verify2faLoginDto,
  Generate2faSetupDto,
  Update2faDto,
  ChangePasswordVerifyOldDto,
  ChangePasswordVerifyOtpDto,
  ChangePasswordSetNewDto,
  CheckOwnership,
  OwnershipGuard,
  CurrentUser,
  RedisService,
} from '@libs/common';
import {
  Controller,
  Post,
  Get,
  Body,
  BadRequestException,
  NotImplementedException,
  UnauthorizedException,
  Req,
  Res,
  Ip,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
  Delete,
  Optional,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import { AUTH_EXTRA_PATTERNS, PASSKEY_PATTERNS } from '@libs/contracts';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { Request, Response } from 'express';

const IS_PROD = process.env.NODE_ENV === 'production';

const ACCESS_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: IS_PROD,
  sameSite: 'lax' as const,
  maxAge: 15 * 60 * 1000,
  path: '/',
};

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: IS_PROD,
  sameSite: 'lax' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/',
};

function decodeJwtExpMs(token?: string): number {
  if (!token) return Date.now() + 15 * 60 * 1000;
  const parts = token.split('.');
  if (parts.length !== 3) return Date.now() + 15 * 60 * 1000;
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8')
    ) as { exp?: unknown };
    if (typeof payload.exp === 'number') return payload.exp * 1000;
  } catch {
    // fallback below
  }
  return Date.now() + 15 * 60 * 1000;
}

function setTokenCookies(
  res: Response,
  tokens: { accessToken?: string; refreshToken?: string }
): number | undefined {
  let expMs: number | undefined;
  if (tokens.accessToken) {
    res.cookie('accessToken', tokens.accessToken, ACCESS_COOKIE_OPTIONS);
    expMs = decodeJwtExpMs(tokens.accessToken);
    // Non-sensitive expiry timestamp so FE Axios can proactively refresh before 401
    res.cookie('sessionExp', String(expMs), {
      httpOnly: false,
      secure: IS_PROD,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }
  if (tokens.refreshToken) {
    res.cookie('refreshToken', tokens.refreshToken, REFRESH_COOKIE_OPTIONS);
  }
  res.cookie('csrfToken', crypto.randomBytes(32).toString('hex'), {
    httpOnly: false,
    secure: IS_PROD,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  return expMs;
}

function clearTokenCookies(res: Response) {
  res.clearCookie('accessToken', { path: '/' });
  res.clearCookie('refreshToken', { path: '/' });
  res.clearCookie('csrfToken', { path: '/' });
  res.clearCookie('sessionExp', { path: '/' });
}

@Controller('auth')
@ApiTags('auth')
export class AuthController {
  constructor(
    private readonly clientService: ClientService,
    @Optional() private readonly redisService?: RedisService
  ) {}

  @ApiOperation({ summary: 'Register a new user' })
  @ApiResponse({ status: 201, description: 'User created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid register fields' })
  @ApiResponse({ status: 409, description: 'User already exists' })
  @ApiResponse({
    status: 500,
    description: 'An unexpected error occurred. Please try again later.',
  })
  @Public()
  @Post('register')
  async register(@Body() createUserDto: CreateUserDto) {
    const { email, password, comfirmPassword } = createUserDto;
    if (!email || !password) {
      throw new BadRequestException('Invalid email or password');
    }
    if (password !== comfirmPassword) {
      throw new BadRequestException(
        'Password and confirm password do not match'
      );
    }
    const existCheck = await firstValueFrom(
      this.clientService.authClient.send<{
        emailExists: boolean;
        usernameExists: boolean;
      }>(MESSAGEPATTERN.USER.CHECK_EXIT_USER, {
        email,
        username: createUserDto.name,
      })
    );
    if (existCheck?.emailExists) {
      throw new BadRequestException('Email already in use');
    }
    const result = await firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.CREATE_USER,
        createUserDto
      )
    );
    return result;
  }

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Login a user' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 400, description: 'Invalid login credentials' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async login(
    @Body() loginDto: LoginDto,
    @Ip() ip: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const { identifier, password } = loginDto;
    if (!identifier || !password)
      throw new BadRequestException('Invalid email or password');

    const result = await firstValueFrom(
      this.clientService.authClient.send(MESSAGEPATTERN.AUTH.LOGIN_USER, {
        identifier,
        password,
        ipAddress: ip,
        userAgent: req.headers['user-agent'] ?? 'unknown',
      })
    );

    if (result?.accessToken) {
      const accessTokenExpiresAt = setTokenCookies(res, result);
      return {
        status: 'success',
        message: 'Login successful',
        accessTokenExpiresAt,
      };
    }
    return result;
  }

  @Public()
  @Post('verify-otp')
  @ApiOperation({ summary: 'Verify OTP' })
  @ApiResponse({ status: 200, description: 'OTP verified successfully' })
  @ApiResponse({ status: 400, description: 'Invalid OTP or email' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async verifyOTP(@Body() verifyOtpDto: VerifyOtpDto) {
    const { otp, email } = verifyOtpDto;
    if (!otp || !email) throw new BadRequestException('Invalid OTP or email');
    const result = await firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.VERIFY_OTP,
        verifyOtpDto
      )
    );
    return result;
  }

  @Public()
  @Post('resend-otp')
  @ApiOperation({ summary: 'Resend OTP' })
  @ApiResponse({ status: 200, description: 'OTP sent successfully' })
  @ApiResponse({ status: 400, description: 'Invalid email' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async resendOTP(@Body('email') email: string) {
    if (!email) throw new BadRequestException('Email is required');
    const result = await firstValueFrom(
      this.clientService.authClient.send(MESSAGEPATTERN.AUTH.RESEND_OTP, email)
    );
    return result;
  }

  @Public()
  @Post('forgot-password')
  @ApiOperation({ summary: 'Forgot password' })
  @ApiResponse({ status: 200, description: 'Forgot password successful' })
  @ApiResponse({ status: 400, description: 'Invalid email' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async forgotPassword(@Body() ForgotPasswordDto: ForgotPasswordDto) {
    const { email } = ForgotPasswordDto;
    if (!email) throw new BadRequestException('Invalid email');
    const result = await firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.FORGOT_PASSWORD,
        email
      )
    );
    return result;
  }

  @Public()
  @Post('reset-password')
  @ApiOperation({ summary: 'Reset password' })
  @ApiResponse({ status: 200, description: 'Reset password successful' })
  @ApiResponse({ status: 400, description: 'Invalid email or password' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async resetPassword(@Body() ResetPasswordDto: ResetPasswordDto) {
    const { email, password, comfirmPassword } = ResetPasswordDto;
    if (!email || !password || !comfirmPassword)
      throw new BadRequestException('Invalid email or password');
    if (password !== comfirmPassword)
      throw new BadRequestException(
        'Password and confirm password do not match'
      );
    const result = await firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.RESET_PASSWORD,
        ResetPasswordDto
      )
    );
    return result;
  }

  @Public()
  @Post('verify-forgot-password')
  @ApiOperation({ summary: 'Verify OTP for forgot password' })
  @ApiResponse({ status: 200, description: 'OTP verified successfully' })
  @ApiResponse({ status: 400, description: 'Invalid OTP or email' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async verifyForgotPassword(
    @Body() verifyForgotPasswordDto: VerifyForgotPasswordDto
  ) {
    const { token, otp, email } = verifyForgotPasswordDto;
    if (!token || !otp || !email)
      throw new BadRequestException('Invalid token or OTP');
    const result = await firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.VERIFY_FORGOT_PASSWORD,
        verifyForgotPasswordDto
      )
    );
    return result;
  }

  @Public()
  @Post('resend-forgot-password')
  @ApiOperation({ summary: 'Resend OTP for forgot password' })
  @ApiResponse({ status: 200, description: 'OTP sent successfully' })
  @ApiResponse({ status: 400, description: 'Invalid email' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async resendOTPForgotPassword(
    @Body() resentForgotPassword: resentForgotPassword
  ) {
    const { email } = resentForgotPassword;
    if (!email) throw new BadRequestException('Invalid email');
    const result = await firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.RESEND_OTP_FORGOT_PASSWORD,
        resentForgotPassword
      )
    );
    return result;
  }

  @Post('logout')
  @ApiOperation({ summary: 'Logout user' })
  @ApiResponse({ status: 200, description: 'logout success' })
  @ApiResponse({ status: 400, description: 'logout fails' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async logout(
    @Req() req: Request,
    @Body() dto: RefreshTokenDto,
    @CurrentUser('userId') userId: string,
    @Res({ passthrough: true }) res: Response
  ) {
    const refreshToken = req.cookies?.refreshToken ?? dto?.refreshToken;
    if (!refreshToken) {
      clearTokenCookies(res);
      return { status: 'success', message: 'Logged out' };
    }
    try {
      return await firstValueFrom(
        this.clientService.authClient.send(MESSAGEPATTERN.AUTH.LOGOUT_USER, {
          refreshToken,
          userId,
        })
      );
    } finally {
      clearTokenCookies(res);
    }
  }

  @Public()
  @Post('refresh-token')
  @ApiOperation({ summary: 'Refresh token and rotate session pair' })
  @ApiResponse({ status: 200, description: 'Refresh token successful' })
  @ApiResponse({ status: 400, description: 'Invalid refresh token' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async refreshToken(
    @Req() req: Request,
    @Ip() ip: string,
    @Body() dto: RefreshTokenDto,
    @Res({ passthrough: true }) res: Response
  ) {
    const refreshToken = req.cookies?.refreshToken ?? dto?.refreshToken;
    if (!refreshToken) {
      clearTokenCookies(res);
      throw new UnauthorizedException('Refresh token missing');
    }
    let result;
    try {
      result = await firstValueFrom(
        this.clientService.authClient.send(MESSAGEPATTERN.AUTH.REFRESH_TOKEN, {
          refreshToken,
          ipAddress: ip,
          userAgent: req.headers['user-agent'] ?? 'unknown',
        })
      );
    } catch (error) {
      clearTokenCookies(res);
      throw error;
    }
    const tokens =
      result?.data?.accessToken || result?.data?.refreshToken
        ? result.data
        : result;
    if (tokens?.accessToken || tokens?.refreshToken) {
      const accessTokenExpiresAt = setTokenCookies(res, tokens);
      return {
        status: result.status ?? 'success',
        message: result.message ?? 'Token refreshed successfully',
        accessTokenExpiresAt,
      };
    }
    clearTokenCookies(res);
    throw new UnauthorizedException('Invalid refresh response');
  }

  @Public()
  @Post('access-token')
  @ApiOperation({ summary: 'Rotate refresh token and get new access token' })
  @ApiResponse({ status: 200, description: 'Get new access token successful' })
  @ApiResponse({ status: 400, description: 'Invalid refresh token' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async getNewAccessToken(
    @Req() req: Request,
    @Ip() ip: string,
    @Body() dto: NewAccessTokenDto,
    @Res({ passthrough: true }) res: Response
  ) {
    const refreshToken = req.cookies?.refreshToken ?? dto?.refreshToken;
    if (!refreshToken) {
      clearTokenCookies(res);
      throw new UnauthorizedException('Refresh token missing');
    }
    let result;
    try {
      result = await firstValueFrom(
        this.clientService.authClient.send(MESSAGEPATTERN.AUTH.NEW_ACCESS_TOKEN, {
          refreshToken,
          ipAddress: ip,
          userAgent: req.headers['user-agent'] ?? 'unknown',
        })
      );
    } catch (error) {
      clearTokenCookies(res);
      throw error;
    }
    const tokens =
      result?.data?.accessToken || result?.data?.refreshToken
        ? result.data
        : result;
    if (tokens?.accessToken || tokens?.refreshToken) {
      const accessTokenExpiresAt = setTokenCookies(res, tokens);
      return {
        status: result.status ?? 'success',
        message: result.message ?? 'New access token generated',
        accessTokenExpiresAt,
      };
    }
    return result;
  }

  @Post('logout-all-devices/:id')
  @ApiOperation({ summary: 'Logout all devices by user ID' })
  @ApiResponse({ status: 200, description: 'Logout all devices successful' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'params', key: 'id' })
  async logoutAllDevices(
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response
  ) {
    const result = await firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.LOGOUT_ALL_DEVICES,
        { userId: id }
      )
    );
    clearTokenCookies(res);
    return result;
  }

  @Post('logout-by-device/:id')
  @ApiOperation({ summary: 'Logout one of the authenticated user sessions' })
  @ApiResponse({ status: 200, description: 'Logout by device successful' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async logoutByDevice(
    @Param('id', ParseUUIDPipe) tokenId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.authClient.send(MESSAGEPATTERN.AUTH.LOGOUT_BY_DEVICE, {
        userId,
        tokenId,
      })
    );
  }

  // ─── Two-Factor Authentication ─────────────────────────────────────────────

  /**
   * Generate 2FA secret.
   * Sends 2FA setup instructions (QR code, secret, and setup URL) to the user's email.
   */
  @Post('2fa/generate')
  @ApiOperation({ summary: 'Generate 2FA secret and send via email' })
  @ApiResponse({
    status: 201,
    description: '2FA setup instructions sent to email',
  })
  @ApiResponse({ status: 400, description: 'Email is required' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'body', key: 'email' })
  async generate2faSecret(@Body() dto: Generate2faSetupDto) {
    const { email, type } = dto;
    if (!email || !type)
      throw new BadRequestException('Email and type are required');
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.GENERATE_2FA_SECRET,
        dto
      )
    );
  }

  /**
   * Confirm 2FA setup.
   * Works for both options: user scanned the QR code OR entered the secret key
   * manually into their authenticator app – both produce the same TOTP code.
   */
  @Post('2fa/verify-setup')
  @ApiOperation({ summary: 'Verify 2FA code and enable 2FA on account' })
  @ApiResponse({ status: 201, description: '2FA enabled successfully' })
  @ApiResponse({ status: 400, description: 'Invalid code or email' })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'body', key: 'email' })
  async verify2faSetup(@Body() dto: Verify2faSetupDto) {
    if (!dto.email || !dto.twoFactorCode || !dto.otp || !dto.type) {
      throw new BadRequestException(
        'Email, 2FA code, OTP, and type are required'
      );
    }
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.VERIFY_2FA_SETUP,
        dto
      )
    );
  }

  /**
   * Verify 2FA during login.
   * Called after login returns `{ requires2fa: true, challengeId }` to exchange
   * the challenge + TOTP code/PIN for a full access + refresh token pair.
   * The challengeId is the proof that the password step succeeded.
   */
  @Public()
  @Post('2fa/verify-login')
  @ApiOperation({ summary: 'Verify 2FA code during login' })
  @ApiResponse({
    status: 201,
    description: 'Returns accessToken and refreshToken',
  })
  @ApiResponse({ status: 400, description: 'Invalid challenge or code' })
  @ApiResponse({ status: 429, description: 'Too many failed attempts' })
  async verify2faLogin(
    @Body() dto: Verify2faLoginDto,
    @Ip() ip: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    if (!dto.challengeId || !dto.twoFactorCode) {
      throw new BadRequestException('Challenge ID and 2FA code are required');
    }
    const payload = {
      challengeId: dto.challengeId,
      twoFactorCode: dto.twoFactorCode,
      ipAddress: ip,
      userAgent: req.headers['user-agent'] ?? 'unknown',
    };
    const result = await firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.VERIFY_2FA_LOGIN,
        payload
      )
    );
    if (result?.accessToken) {
      const accessTokenExpiresAt = setTokenCookies(res, result);
      return {
        status: 'success',
        message: 'Login successful',
        accessTokenExpiresAt,
      };
    }
    return result;
  }

  @Post('2fa/update')
  @ApiOperation({ summary: 'Update 2FA settings' })
  @ApiResponse({
    status: 201,
    description: '2FA status updated',
  })
  @ApiResponse({ status: 400, description: 'Invalid code or email' })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'body', key: 'email' })
  async update2fa(@Body() dto: Update2faDto) {
    const { email, otp } = dto;
    if (!email || !otp) {
      throw new BadRequestException('Email and OTP are required');
    }
    return firstValueFrom(
      this.clientService.authClient.send(MESSAGEPATTERN.AUTH.UPDATE_2FA, dto)
    );
  }

  /**
   * Step 1 – Initiate 2FA disable.
   * Sends a verification OTP to the user's registered email.
   */
  @Post('2fa/disable')
  @ApiOperation({ summary: 'Request OTP to disable 2FA' })
  @ApiResponse({ status: 201, description: 'OTP sent to email' })
  @ApiResponse({
    status: 400,
    description: 'Email is required or 2FA not enabled',
  })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'body', key: 'email' })
  async requestDisable2fa(@Body('email') email: string) {
    if (!email) throw new BadRequestException('Email is required');
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.REQUEST_DISABLE_2FA,
        email
      )
    );
  }

  /**
   * Step 2 – Confirm 2FA disable.
   * Validates the OTP and clears all 2FA data from the account.
   */
  @Post('2fa/disable/confirm')
  @ApiOperation({ summary: 'Verify OTP and disable 2FA on the account' })
  @ApiResponse({ status: 201, description: '2FA disabled successfully' })
  @ApiResponse({ status: 400, description: 'Invalid OTP or email' })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'body', key: 'email' })
  async confirmDisable2fa(@Body() dto: Disable2faDto) {
    if (!dto.email || !dto.otp) {
      throw new BadRequestException('Email and OTP are required');
    }
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.CONFIRM_DISABLE_2FA,
        dto
      )
    );
  }

  // ─── 3-Step Change Password ────────────────────────────────────────────────

  @Post('change-password/verify-old')
  @ApiOperation({ summary: 'Step 1: Verify old password and send OTP' })
  @ApiResponse({ status: 200, description: 'OTP sent to email' })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'body', key: 'email' })
  async changePasswordVerifyOld(@Body() dto: ChangePasswordVerifyOldDto) {
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.CHANGE_PASSWORD_VERIFY_OLD,
        dto
      )
    );
  }

  @Post('change-password/verify-otp')
  @ApiOperation({ summary: 'Step 2: Verify OTP and get change token' })
  @ApiResponse({ status: 200, description: 'OTP verified, change token issued' })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'body', key: 'email' })
  async changePasswordVerifyOtp(@Body() dto: ChangePasswordVerifyOtpDto) {
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.CHANGE_PASSWORD_VERIFY_OTP,
        dto
      )
    );
  }

  @Post('change-password/set-new')
  @ApiOperation({ summary: 'Step 3: Set new password with change token' })
  @ApiResponse({ status: 200, description: 'Password changed successfully' })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'body', key: 'email' })
  async changePasswordSetNew(@Body() dto: ChangePasswordSetNewDto) {
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.CHANGE_PASSWORD_SET_NEW,
        dto
      )
    );
  }

  // ─── Phase 2 FE-aligned Auth & Session Endpoints ───────────────────────────

  @Post('logout-all')
  @ApiOperation({ summary: 'Logout all active devices for current user' })
  async logoutAllCurrent(
    @CurrentUser('userId') userId: string,
    @Res({ passthrough: true }) res: Response
  ) {
    const result = await firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.LOGOUT_ALL_DEVICES,
        { userId }
      )
    );
    clearTokenCookies(res);
    return result;
  }

  @Get('sessions')
  @ApiOperation({ summary: 'List active device sessions for current user' })
  async listSessions(@CurrentUser() user: { userId: string; familyId?: string }) {
    return firstValueFrom(
      this.clientService.authClient.send(AUTH_EXTRA_PATTERNS.SESSIONS_LIST, {
        userId: user.userId,
        currentFamilyId: user.familyId,
      })
    );
  }

  @Delete('sessions/:id')
  @ApiOperation({ summary: 'Revoke one device session by ID/familyId' })
  async revokeSessionById(
    @Param('id', ParseUUIDPipe) sessionId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.authClient.send(MESSAGEPATTERN.AUTH.LOGOUT_BY_DEVICE, {
        userId,
        tokenId: sessionId,
      })
    );
  }

  @Post('password/change')
  @ApiOperation({ summary: 'Change password directly (authenticated)' })
  async changePasswordDirect(
    @CurrentUser('userId') userId: string,
    @Body()
    body: {
      currentPassword: string;
      newPassword: string;
      comfirmPassword: string;
    },
    @Res({ passthrough: true }) res: Response
  ) {
    if (!body?.currentPassword || !body?.newPassword || !body?.comfirmPassword) {
      throw new BadRequestException('All password fields are required');
    }
    const result = await firstValueFrom(
      this.clientService.authClient.send(
        AUTH_EXTRA_PATTERNS.CHANGE_PASSWORD_DIRECT,
        { userId, ...body }
      )
    );
    clearTokenCookies(res);
    return result;
  }

  @Delete('account')
  @ApiOperation({ summary: 'Delete current user account (soft delete)' })
  async deleteCurrentAccount(
    @CurrentUser('userId') userId: string,
    @Body('password') password: string,
    @Res({ passthrough: true }) res: Response
  ) {
    if (!password) throw new BadRequestException('Password is required');
    const result = await firstValueFrom(
      this.clientService.authClient.send(
        AUTH_EXTRA_PATTERNS.DELETE_ACCOUNT_DIRECT,
        { userId, password }
      )
    );
    clearTokenCookies(res);
    return result;
  }

  @Post('passkeys/register/options')
  @ApiOperation({ summary: 'Generate WebAuthn passkey registration challenge' })
  passkeyRegisterOptions(
    @CurrentUser('userId') userId: string,
    @CurrentUser('email') email: string,
    @Req() req: Request
  ) {
    const host = (req.headers.host ?? 'localhost').split(':')[0];
    return firstValueFrom(
      this.clientService.authClient.send(PASSKEY_PATTERNS.REGISTER_OPTIONS, {
        userId,
        email,
        rpId: host,
      })
    );
  }

  @Post('2fa/recovery-codes')
  @ApiOperation({ summary: 'Regenerate 10 one-time 2FA recovery codes' })
  regenerateRecoveryCodes(@CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.authClient.send(
        AUTH_EXTRA_PATTERNS.REGENERATE_RECOVERY_CODES,
        { userId }
      )
    );
  }

  @Post('passkeys/register/verify')
  @ApiOperation({ summary: 'Verify and persist WebAuthn passkey credential' })
  passkeyRegisterVerify(
    @CurrentUser('userId') userId: string,
    @Body()
    body: {
      credentialId: string;
      publicKey: string;
      deviceName?: string;
      challenge?: string;
      clientDataJSON?: string;
    }
  ) {
    if (!body?.credentialId || !body?.publicKey) {
      throw new BadRequestException('credentialId and publicKey are required');
    }
    return firstValueFrom(
      this.clientService.authClient.send(PASSKEY_PATTERNS.REGISTER_VERIFY, {
        userId,
        ...body,
      })
    );
  }

  @Public()
  @Post('passkeys/login/options')
  @ApiOperation({ summary: 'Generate WebAuthn passkey login challenge' })
  passkeyLoginOptions(@Body() body: { email?: string }, @Req() req: Request) {
    const host = (req.headers.host ?? 'localhost').split(':')[0];
    return firstValueFrom(
      this.clientService.authClient.send(PASSKEY_PATTERNS.LOGIN_OPTIONS, {
        email: body?.email,
        rpId: host,
      })
    );
  }

  @Public()
  @Post('passkeys/login/verify')
  @ApiOperation({ summary: 'Verify WebAuthn passkey login assertion and issue session cookies' })
  async passkeyLoginVerify(
    @Body()
    body: {
      challengeId: string;
      credentialId: string;
      clientDataJSON?: string;
      authenticatorData?: string;
      signature?: string;
    },
    @Ip() ipAddress: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    if (!body?.challengeId || !body?.credentialId) {
      throw new BadRequestException('challengeId and credentialId are required');
    }
    const tokens = await firstValueFrom<{
      accessToken?: string;
      refreshToken?: string;
    }>(
      this.clientService.authClient.send(PASSKEY_PATTERNS.LOGIN_VERIFY, {
        ...body,
        ipAddress,
        userAgent: req.headers['user-agent'] ?? 'unknown',
      })
    );
    const accessTokenExpiresAt = setTokenCookies(res, tokens);
    return {
      status: 'success',
      message: 'Login successful',
      accessTokenExpiresAt,
    };
  }

  @Get('passkeys')
  @ApiOperation({ summary: 'List registered passkeys for current user' })
  listPasskeys(@CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.authClient.send(PASSKEY_PATTERNS.LIST, { userId })
    );
  }

  @Delete('passkeys/:id')
  @ApiOperation({ summary: 'Remove a registered passkey' })
  deletePasskey(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.authClient.send(PASSKEY_PATTERNS.DELETE, {
        id,
        userId,
      })
    );
  }

  @Public()
  @Get('google')
  @ApiOperation({ summary: 'Initiate Google OAuth 2.0 login flow' })
  async googleLogin(@Res() res: Response) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;
    if (!clientId || !redirectUri) {
      throw new NotImplementedException(
        'Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_REDIRECT_URI.'
      );
    }
    const state = crypto.randomBytes(16).toString('hex');
    await this.redisService?.setString(`oauth:google:state:${state}`, '1', 300);
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('state', state);
    return res.redirect(url.toString());
  }

  @Public()
  @Get('google/callback')
  @ApiOperation({ summary: 'Complete Google OAuth 2.0 login flow and set session cookies' })
  async googleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Ip() ipAddress: string,
    @Req() req: Request,
    @Res() res: Response
  ) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:3100';
    if (!clientId || !clientSecret || !redirectUri) {
      throw new NotImplementedException('Google OAuth is not fully configured');
    }
    if (!code || !state) {
      throw new BadRequestException('Missing OAuth code or state');
    }
    if (this.redisService) {
      const saved = await this.redisService.getString(`oauth:google:state:${state}`);
      if (!saved) {
        throw new UnauthorizedException('Invalid or expired OAuth state');
      }
      await this.redisService.deleteKey(`oauth:google:state:${state}`);
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!tokenRes.ok) {
      throw new UnauthorizedException('Failed to exchange Google OAuth code');
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new UnauthorizedException('Google access token missing');
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!userRes.ok) {
      throw new UnauthorizedException('Failed to fetch Google user profile');
    }
    const profile = (await userRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };
    if (!profile.email || !profile.email_verified) {
      throw new UnauthorizedException('Google account email is not verified');
    }

    const tokens = await firstValueFrom<{
      accessToken?: string;
      refreshToken?: string;
    }>(
      this.clientService.authClient.send(AUTH_EXTRA_PATTERNS.OAUTH_LOGIN, {
        email: profile.email,
        name: profile.name,
        avatar: profile.picture,
        ipAddress,
        userAgent: req.headers['user-agent'] ?? 'unknown',
      })
    );
    setTokenCookies(res, tokens);
    return res.redirect(`${frontendUrl.replace(/\/$/, '')}/`);
  }
}
