import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { instanceToPlain } from 'class-transformer';
import {
  AccountStatus,
  ETokenType,
  ETwoFactorType,
  TokenService,
  User,
} from '@libs/common';
import { AuthService } from './auth.service';
import { AuthTwoFactorService } from './auth-two-factor.service';
import { AuthPasswordService } from './auth-password.service';
import { AuthVerificationService } from './auth-verification.service';

describe('Auth Argon2id hash verification & serialization', () => {
  const createTokenService = () =>
    new TokenService(
      { signAsync: jest.fn(), verify: jest.fn() } as never,
      { manager: { transaction: jest.fn() } } as never,
      { get: jest.fn(() => 'test-secret') } as never
    );

  const createRedisMock = () => {
    const store = new Map<string, { token: string; hashedOtp: string }>();
    const counters = new Map<string, number>();
    return {
      setRedisVerifyData: jest.fn(async ({ token, userId, tokenType, hashedOtp }) => {
        store.set(`${tokenType}:${userId}`, { token, hashedOtp });
      }),
      getRedisVerifyData: jest.fn(async (userId, tokenType) => {
        return store.get(`${tokenType}:${userId}`) ?? null;
      }),
      deleteRedisVerifyData: jest.fn(async (userId, tokenType) => {
        store.delete(`${tokenType}:${userId}`);
      }),
      incrementCounter: jest.fn(async (key: string) => {
        const next = (counters.get(key) ?? 0) + 1;
        counters.set(key, next);
        return next;
      }),
      getCounter: jest.fn(async (key: string) => counters.get(key) ?? 0),
      deleteKey: jest.fn(async (key: string) => {
        counters.delete(key);
      }),
    };
  };

  it('verifies Argon2id account activation OTP and rejects wrong OTP', async () => {
    const tokenService = createTokenService();
    const redis = createRedisMock();
    const verification = new AuthVerificationService(redis as never, tokenService);
    const { otp, hashedOtp } = await verification.generateOtpWithHash();
    expect(hashedOtp.startsWith('$argon2id$')).toBe(true);

    const user: Partial<User> = {
      id: 'user-1',
      email: 'a@example.com',
      name: 'User A',
      roles: [],
    };
    const userRepo = {
      findOne: jest.fn(async () => user),
      update: jest.fn(async () => undefined),
    };
    const kafka = { emit: jest.fn() };
    const authService = new AuthService(
      userRepo as never,
      tokenService,
      {} as never,
      redis as never,
      {} as never,
      {} as never,
      kafka as never,
      verification,
      {} as never,
      {} as never
    );

    await redis.setRedisVerifyData({
      token: '',
      userId: 'user-1',
      tokenType: ETokenType.active_account,
      hashedOtp,
      expiresIn: 600,
    });

    await expect(
      authService.verifyAccountActivationOtp('000000', 'a@example.com')
    ).rejects.toBeInstanceOf(BadRequestException);

    const res = await authService.verifyAccountActivationOtp(otp, 'a@example.com');
    expect(res.status).toBe('success');
    expect(userRepo.update).toHaveBeenCalledWith('user-1', {
      status: true,
      accountStatus: AccountStatus.ACTIVE,
    });
  });

  it('verifies Argon2id OTP on 2FA disable and Argon2id PIN on 2FA login', async () => {
    const tokenService = createTokenService();
    const redis = createRedisMock();
    const verification = new AuthVerificationService(redis as never, tokenService);
    const { otp, hashedOtp } = await verification.generateOtpWithHash();
    const pinHash = await tokenService.generateHashPassword('123456');

    const user: Partial<User> = {
      id: 'user-2',
      email: 'b@example.com',
      name: 'User B',
      status: true,
      isTwoFactorEnabled: true,
      twoFactorType: ETwoFactorType.PIN,
      twoFactorSecret: pinHash,
      roles: [],
    };
    const userRepo = {
      findOne: jest.fn(async () => user),
      update: jest.fn(async () => undefined),
    };
    const emailService = { SendEMail: jest.fn(async () => undefined) };
    const sessionService = {
      revokeAllUserSessions: jest.fn(async () => undefined),
      createSessionTokens: jest.fn(async () => ({
        accessToken: 'acc',
        refreshToken: 'ref',
      })),
    };
    const service = new AuthTwoFactorService(
      userRepo as never,
      tokenService,
      emailService as never,
      redis as never,
      verification,
      sessionService as never
    );

    const challenge = await service.createTwoFactorLoginChallenge(user as User);
    await expect(
      service.verifyTwoFactorLogin(
        { challengeId: challenge.challengeId, twoFactorCode: '999999' },
        '127.0.0.1',
        'jest'
      )
    ).rejects.toBeInstanceOf(UnauthorizedException);

    const tokens = await service.verifyTwoFactorLogin(
      { challengeId: challenge.challengeId, twoFactorCode: '123456' },
      '127.0.0.1',
      'jest'
    );
    expect(tokens).toEqual({ accessToken: 'acc', refreshToken: 'ref' });

    await redis.setRedisVerifyData({
      token: '',
      userId: 'user-2',
      tokenType: ETokenType.disable_2fa,
      hashedOtp,
      expiresIn: 600,
    });
    const disableRes = await service.confirmAndDisableTwoFactor({
      email: 'b@example.com',
      otp,
    });
    expect(disableRes.status).toBe('success');
    expect(sessionService.revokeAllUserSessions).toHaveBeenCalledWith('user-2');
  });

  it('verifies Argon2id OTP, changePasswordToken, and password reset token', async () => {
    const tokenService = createTokenService();
    const redis = createRedisMock();
    const verification = new AuthVerificationService(redis as never, tokenService);
    const { otp, hashedOtp } = await verification.generateOtpWithHash();
    const { rawResetToken, hashedResetToken } =
      await verification.generatePasswordResetToken();
    expect(hashedResetToken.startsWith('$argon2id$')).toBe(true);

    const user: Partial<User> = {
      id: 'user-3',
      email: 'c@example.com',
      name: 'User C',
      password: 'old',
    };
    const userRepo = {
      findOne: jest.fn(async () => user),
      save: jest.fn(async (u) => u),
    };
    const sessionService = {
      revokeAllUserSessions: jest.fn(async () => undefined),
    };
    const passwordService = new AuthPasswordService(
      userRepo as never,
      tokenService,
      { SendEMail: jest.fn() } as never,
      redis as never,
      verification,
      sessionService as never
    );

    await redis.setRedisVerifyData({
      token: '',
      userId: 'user-3',
      tokenType: ETokenType.change_password,
      hashedOtp,
      expiresIn: 600,
    });
    const step2 = await passwordService.verifyPasswordChangeOtp({
      email: 'c@example.com',
      otp,
    });
    const changePasswordToken = (step2.data as { changePasswordToken: string })
      .changePasswordToken;

    const step3 = await passwordService.setNewPassword({
      email: 'c@example.com',
      changePasswordToken,
      newPassword: 'NewStrongPassword1!',
      confirmNewPassword: 'NewStrongPassword1!',
    });
    expect(step3.status).toBe('success');

    const { otp: resetOtp, hashedOtp: resetHashedOtp } =
      await verification.generateOtpWithHash();
    await redis.setRedisVerifyData({
      token: hashedResetToken,
      userId: 'user-3',
      tokenType: ETokenType.reset_password,
      hashedOtp: resetHashedOtp,
      expiresIn: 600,
    });
    const resetRes = await passwordService.verifyPasswordResetOtp({
      email: 'c@example.com',
      token: rawResetToken,
      otp: resetOtp,
    });
    expect(resetRes.status).toBe('success');
  });

  it('omits password and twoFactorSecret when serializing User with instanceToPlain', () => {
    const user = new User();
    user.id = 'user-4';
    user.email = 'd@example.com';
    user.name = 'User D';
    user.password = '$argon2id$secret-password';
    user.twoFactorSecret = 'BASE32SECRETVALUE';

    const plain = instanceToPlain(user) as Record<string, unknown>;
    expect(plain.email).toBe('d@example.com');
    expect(plain.password).toBeUndefined();
    expect(plain.twoFactorSecret).toBeUndefined();
  });
});
