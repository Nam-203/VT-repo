import * as bcrypt from 'bcrypt';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { RefreshToken } from '../entities/refreshTokenEntities/refresh_token.entity';
import { TokenService } from './token.service';

describe('TokenService atomic refresh and family rotation', () => {
  const REFRESH_SECRET = 'test-refresh-secret-value-at-least-32-chars';
  const ACCESS_SECRET = 'test-access-secret-value-at-least-32-chars';
  const ISSUER = 'auth-service';
  const AUDIENCE = 'api-gateway';
  const FAMILY_ID = '11111111-1111-4111-8111-111111111111';

  let service: TokenService;
  let jwtService: JwtService;
  let mockTxManager: {
    update: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let mockRefreshTokenRepo: {
    findOne: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    manager: { transaction: jest.Mock };
  };
  let mockConfigService: { get: jest.Mock };
  let mockRedisService: {
    markFamilyRevoked: jest.Mock;
    markUserSessionsRevoked: jest.Mock;
  };

  beforeEach(() => {
    jwtService = new JwtService();
    mockTxManager = {
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn((_entity: unknown, data: Partial<RefreshToken>) => data),
      save: jest.fn().mockResolvedValue({}),
    };
    mockRefreshTokenRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
      create: jest.fn((entity: Partial<RefreshToken>) => entity),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      manager: {
        transaction: jest.fn(
          async (callback: (manager: typeof mockTxManager) => Promise<void>) =>
            callback(mockTxManager)
        ),
      },
    };
    mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'JWT_REFRESH_TOKEN_SECRET') return REFRESH_SECRET;
        if (key === 'JWT_REFRESH_TOKEN_EXPIRATION_TIME') return '7d';
        if (key === 'JWT_ACCESS_TOKEN_SECRET') return ACCESS_SECRET;
        if (key === 'JWT_ACCESS_TOKEN_EXPIRATION_TIME') return '15m';
        if (key === 'JWT_ISSUER') return ISSUER;
        if (key === 'JWT_AUDIENCE') return AUDIENCE;
        return undefined;
      }),
    };
    mockRedisService = {
      markFamilyRevoked: jest.fn().mockResolvedValue(undefined),
      markUserSessionsRevoked: jest.fn().mockResolvedValue(undefined),
    };
    service = new TokenService(
      jwtService,
      mockRefreshTokenRepo as unknown as Repository<RefreshToken>,
      mockConfigService as unknown as ConfigService,
      mockRedisService as never
    );
  });

  const signRefreshJwt = (
    overrides: Record<string, unknown> = {},
    expiresIn = '7d'
  ): string =>
    jwtService.sign(
      { id: 'user-a', type: 'refresh', jti: 'jti-1', ...overrides },
      {
        secret: REFRESH_SECRET,
        expiresIn,
        algorithm: 'HS256',
        issuer: ISSUER,
        audience: AUDIENCE,
      }
    );

  const createMockRefreshEntity = (
    token: string,
    overrides: Partial<RefreshToken> = {}
  ): RefreshToken =>
    ({
      id: 'token-record-1',
      token,
      userId: 'user-a',
      familyId: FAMILY_ID,
      revoked: false,
      userAgent: 'Mozilla/5.0 Chrome/120',
      ipAddress: '127.0.0.1',
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'user-a',
        email: 'a@example.com',
        name: 'User A',
        status: true,
        roles: [],
      },
      ...overrides,
    }) as unknown as RefreshToken;

  it('rejects a token whose type is not refresh', async () => {
    const inputAccessLikeToken = signRefreshJwt({ type: 'access' });

    await expect(service.refresh(inputAccessLikeToken)).rejects.toThrow(
      UnauthorizedException
    );
  });

  it('rejects an expired refresh token', async () => {
    const inputExpiredToken = signRefreshJwt({}, '-10s');

    await expect(service.refresh(inputExpiredToken)).rejects.toThrow(
      UnauthorizedException
    );
  });

  it('revokes only the affected familyId when a revoked token is reused', async () => {
    const inputRevokedToken = signRefreshJwt();
    mockRefreshTokenRepo.findOne.mockResolvedValue(
      createMockRefreshEntity(inputRevokedToken, { revoked: true })
    );

    await expect(service.refresh(inputRevokedToken)).rejects.toThrow(
      UnauthorizedException
    );
    expect(mockRefreshTokenRepo.update).toHaveBeenCalledWith(
      { familyId: FAMILY_ID, revoked: false },
      { revoked: true }
    );
    expect(mockRedisService.markFamilyRevoked).toHaveBeenCalledWith(
      FAMILY_ID,
      900
    );
  });

  it('prevents concurrent double-rotation via atomic conditional update', async () => {
    const inputRefreshToken = signRefreshJwt();
    mockRefreshTokenRepo.findOne.mockResolvedValue(
      createMockRefreshEntity(inputRefreshToken)
    );
    mockTxManager.update.mockResolvedValueOnce({ affected: 0 });

    await expect(service.refresh(inputRefreshToken)).rejects.toThrow(
      UnauthorizedException
    );
    expect(mockTxManager.save).not.toHaveBeenCalled();
    expect(mockTxManager.update).toHaveBeenCalledWith(
      RefreshToken,
      { familyId: FAMILY_ID, revoked: false },
      { revoked: true }
    );
  });

  it('rotates atomically, keeps familyId, and does not block on User-Agent change', async () => {
    const inputRefreshToken = signRefreshJwt();
    mockRefreshTokenRepo.findOne.mockResolvedValue(
      createMockRefreshEntity(inputRefreshToken)
    );

    const actualPair = await service.refresh(inputRefreshToken, {
      userAgent: 'Mozilla/5.0 Chrome/121',
      ipAddress: '10.0.0.2',
    });

    const decodedAccess = jwtService.verify<{
      id: string;
      type: string;
      familyId: string;
      iss: string;
      aud: string;
    }>(actualPair.accessToken, {
      secret: ACCESS_SECRET,
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    const decodedRefresh = jwtService.verify<{
      id: string;
      type: string;
      jti: string;
    }>(actualPair.refreshToken, {
      secret: REFRESH_SECRET,
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
    });

    expect(decodedAccess.id).toBe('user-a');
    expect(decodedAccess.type).toBe('access');
    expect(decodedAccess.familyId).toBe(FAMILY_ID);
    expect(decodedRefresh.id).toBe('user-a');
    expect(decodedRefresh.type).toBe('refresh');
    expect(decodedRefresh.jti).toBeTruthy();
    expect(mockRefreshTokenRepo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { token: service.hashToken(inputRefreshToken) },
      })
    );
    expect(mockTxManager.update).toHaveBeenCalledWith(
      RefreshToken,
      {
        id: 'token-record-1',
        revoked: false,
        token: service.hashToken(inputRefreshToken),
      },
      { revoked: true }
    );
    expect(mockTxManager.create).toHaveBeenCalledWith(
      RefreshToken,
      expect.objectContaining({
        token: service.hashToken(actualPair.refreshToken),
        userId: 'user-a',
        familyId: FAMILY_ID,
        revoked: false,
        ipAddress: '10.0.0.2',
        userAgent: 'Mozilla/5.0 Chrome/121',
      })
    );
    expect(mockTxManager.save).toHaveBeenCalledTimes(1);
  });

  it('stores only SHA-256 hash when generating a new refresh token', async () => {
    const actualRawToken = await service.generateRefreshToken(
      { id: 'user-a', email: 'a@example.com' },
      '127.0.0.1',
      'Mozilla/5.0 Chrome/120'
    );

    expect(mockRefreshTokenRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        token: service.hashToken(actualRawToken),
        userId: 'user-a',
        revoked: false,
      })
    );
    expect(mockRefreshTokenRepo.save).toHaveBeenCalledTimes(1);
  });

  it('hashes passwords with Argon2id and verifies without needing rehash', async () => {
    const hash = await service.generateHashPassword('Str0ng!Pass');
    expect(hash.startsWith('$argon2id$')).toBe(true);

    const ok = await service.verifyPassword('Str0ng!Pass', hash);
    expect(ok).toEqual({ valid: true, needsRehash: false });

    const bad = await service.verifyPassword('WrongPass', hash);
    expect(bad).toEqual({ valid: false, needsRehash: false });
  });

  it('verifies legacy bcrypt hashes and signals needsRehash=true', async () => {
    const legacyHash = await bcrypt.hash('Legacy!123', 4);
    const result = await service.verifyPassword('Legacy!123', legacyHash);
    expect(result).toEqual({ valid: true, needsRehash: true });

    const wrong = await service.verifyPassword('Nope', legacyHash);
    expect(wrong).toEqual({ valid: false, needsRehash: false });
  });
});
