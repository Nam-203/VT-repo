import {
  BadGatewayException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import * as bcrypt from 'bcrypt';
import * as crypto from 'node:crypto';
import { EntityManager, Repository } from 'typeorm';
import { JwtConfigKey } from '../constants/jwt.constants';
import {
  RefreshTokenContext,
  TokenPairResult,
} from '../dto/userdto/login.dto';
import { RefreshToken } from '../entities/refreshTokenEntities/refresh_token.entity';
import { User } from '../entities/userEntities/user.entity';
import { RedisService } from '../redis/redis.service';
import {
  buildUserTokenPayload,
  DEFAULT_JWT_AUDIENCE,
  DEFAULT_JWT_ISSUER,
  hashRawToken,
  JWT_ALGORITHM,
  JwtUserPayload,
  parseExpireTimeMs,
} from './token.helpers';

interface RotationInput {
  existing: RefreshToken;
  existingHash: string;
  nextHash: string;
  familyId: string;
  expiresAt: Date;
  context?: RefreshTokenContext;
}

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);

  constructor(
    private readonly jwtService: JwtService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepo: Repository<RefreshToken>,
    private readonly configService: ConfigService,
    @Optional() private readonly redisService?: RedisService
  ) {}

  /** Returns the configured access token lifetime in seconds (fallback 15 minutes). */
  getAccessTokenTtlSeconds(): number {
    const ms = parseExpireTimeMs(this.getJwtConfig('access').expiresIn);
    return ms > 0 ? Math.ceil(ms / 1000) : 15 * 60;
  }

  /** Signs a short-lived access token with `type: 'access'`. */
  async generateToken(payload: JwtUserPayload): Promise<string> {
    const { secret, expiresIn, issuer, audience } = this.getJwtConfig('access');
    return this.jwtService.signAsync(
      { ...payload, type: 'access' },
      {
        secret,
        expiresIn: expiresIn as JwtSignOptions['expiresIn'],
        algorithm: JWT_ALGORITHM,
        issuer,
        audience,
      }
    );
  }

  /** Issues a new refresh token bound to a session family and saves its SHA-256 hash. */
  async generateRefreshToken(
    payload: JwtUserPayload,
    ipAddress?: string,
    userAgent?: string,
    familyId: string = crypto.randomUUID()
  ): Promise<string> {
    const userId = payload.id ?? payload.sub;
    const { token, expiresAt } = await this.signRefreshToken(userId as string);
    const entity = this.refreshTokenRepo.create({
      token: this.hashToken(token),
      user: payload as unknown as User,
      userId,
      familyId,
      expiresAt,
      revoked: false,
      ipAddress,
      userAgent,
    });
    await this.refreshTokenRepo.save(entity);
    return token;
  }

  /** Atomically verifies, rotates, and returns a new `{ accessToken, refreshToken }` pair. */
  async refresh(
    rawToken: string,
    context?: RefreshTokenContext
  ): Promise<TokenPairResult> {
    try {
      const existing = await this.validateRefreshToken(rawToken, context);
      const familyId = existing.familyId ?? crypto.randomUUID();
      const accessToken = await this.generateToken({
        ...buildUserTokenPayload(existing.user),
        familyId,
      });
      const { token: nextRefreshToken, expiresAt } =
        await this.signRefreshToken(existing.user.id);
      await this.rotateInTransaction({
        existing,
        existingHash: this.hashToken(rawToken),
        nextHash: this.hashToken(nextRefreshToken),
        familyId,
        expiresAt,
        context,
      });
      return { accessToken, refreshToken: nextRefreshToken };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new BadGatewayException(error);
    }
  }

  /** Extracts a Bearer token from an Authorization header. */
  async extractTokenFromHeader(authHeader: string): Promise<string | null> {
    const parts = authHeader.split(' ');
    return parts.length === 2 && parts[0] === 'Bearer' ? parts[1] : null;
  }

  /** Computes the SHA-256 hex digest of a raw refresh token. */
  hashToken(rawToken: string): string {
    return hashRawToken(rawToken);
  }

  /** Verifies a JWT string against a secret with HS256, issuer, and audience checks. */
  async verifyToken(token: string, secret: string): Promise<JwtUserPayload> {
    const { issuer, audience } = this.getJwtConfig('access');
    try {
      return this.jwtService.verify<JwtUserPayload>(token, {
        secret,
        algorithms: [JWT_ALGORITHM],
        issuer,
        audience,
      });
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }

  /** Hashes a plain password using Argon2id (OWASP recommended parameters). */
  async generateHashPassword(password: string): Promise<string> {
    return argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  /**
   * Verifies a password against an Argon2id hash or legacy bcrypt hash.
   * Returns `needsRehash: true` when a legacy bcrypt hash matches so callers
   * can transparently upgrade the stored hash to Argon2id.
   */
  async verifyPassword(
    plain: string,
    hash: string
  ): Promise<{ valid: boolean; needsRehash: boolean }> {
    if (!hash) return { valid: false, needsRehash: false };
    if (hash.startsWith('$argon2')) {
      try {
        const valid = await argon2.verify(hash, plain);
        return { valid, needsRehash: false };
      } catch {
        return { valid: false, needsRehash: false };
      }
    }
    const valid = await bcrypt.compare(plain, hash);
    return { valid, needsRehash: valid };
  }

  private async signRefreshToken(
    userId: string
  ): Promise<{ token: string; expiresAt: Date }> {
    const { secret, expiresIn, issuer, audience } =
      this.getJwtConfig('refresh');
    const token = await this.jwtService.signAsync(
      { id: userId, type: 'refresh', jti: crypto.randomUUID() },
      {
        secret,
        expiresIn: expiresIn as JwtSignOptions['expiresIn'],
        algorithm: JWT_ALGORITHM,
        issuer,
        audience,
      }
    );
    const expiresAt = new Date(Date.now() + parseExpireTimeMs(expiresIn));
    return { token, expiresAt };
  }

  private async validateRefreshToken(
    rawToken: string,
    context?: RefreshTokenContext
  ): Promise<RefreshToken> {
    if (!rawToken) throw new UnauthorizedException('Refresh token is required');
    const tokenUserId = this.verifyRefreshSignature(rawToken);
    const record = await this.refreshTokenRepo.findOne({
      where: { token: this.hashToken(rawToken) },
      relations: ['user', 'user.roles', 'user.roles.permissions'],
    });
    if (!record) throw new UnauthorizedException('Refresh token not found');
    if (record.revoked) {
      await this.revokeFamily(record);
      throw new UnauthorizedException(
        'Refresh token reuse detected. Session family has been revoked'
      );
    }
    if (record.userId !== tokenUserId) {
      throw new ForbiddenException('Refresh token owner mismatch');
    }
    if (new Date() > record.expiresAt) {
      throw new UnauthorizedException('Refresh token has expired');
    }
    if (!record.user) {
      throw new UnauthorizedException('User not found for refresh token');
    }
    this.logDeviceAnomaly(record, context);
    return record;
  }

  private async rotateInTransaction(input: RotationInput): Promise<void> {
    const { existing, existingHash, nextHash, familyId, expiresAt, context } =
      input;
    await this.refreshTokenRepo.manager.transaction(async (manager) => {
      const result = await manager.update(
        RefreshToken,
        { id: existing.id, revoked: false, token: existingHash },
        { revoked: true }
      );
      if (result.affected !== 1) {
        await this.revokeFamily(existing, manager);
        throw new UnauthorizedException('Refresh token already used');
      }
      const nextEntity = manager.create(RefreshToken, {
        token: nextHash,
        userId: existing.user.id,
        familyId,
        expiresAt,
        revoked: false,
        ipAddress: context?.ipAddress ?? existing.ipAddress,
        userAgent: context?.userAgent ?? existing.userAgent,
      });
      await manager.save(RefreshToken, nextEntity);
    });
  }

  private async revokeFamily(
    record: RefreshToken,
    manager?: EntityManager
  ): Promise<void> {
    const criteria = record.familyId
      ? { familyId: record.familyId, revoked: false }
      : { userId: record.userId, revoked: false };
    if (manager) {
      await manager.update(RefreshToken, criteria, { revoked: true });
    } else {
      await this.refreshTokenRepo.update(criteria, { revoked: true });
    }
    const ttlSeconds = this.getAccessTokenTtlSeconds();
    if (record.familyId) {
      await this.redisService?.markFamilyRevoked(record.familyId, ttlSeconds);
      return;
    }
    await this.redisService?.markUserSessionsRevoked(record.userId, ttlSeconds);
  }

  private verifyRefreshSignature(rawToken: string): string {
    const { secret, issuer, audience } = this.getJwtConfig('refresh');
    try {
      const decoded = this.jwtService.verify<JwtUserPayload>(rawToken, {
        secret,
        algorithms: [JWT_ALGORITHM],
        issuer,
        audience,
      });
      if (decoded?.type !== 'refresh') {
        throw new UnauthorizedException('Invalid token type');
      }
      const userId = decoded.id ?? decoded.sub;
      if (!userId) throw new UnauthorizedException('Invalid refresh payload');
      return userId;
    } catch (err) {
      if (err instanceof HttpException) throw err;
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  private logDeviceAnomaly(
    record: RefreshToken,
    context?: RefreshTokenContext
  ): void {
    const tag = `user=${record.userId} family=${record.familyId ?? 'legacy'}`;
    const hasUaChange =
      record.userAgent &&
      context?.userAgent &&
      record.userAgent !== 'unknown' &&
      context.userAgent !== 'unknown' &&
      record.userAgent !== context.userAgent;
    if (hasUaChange) {
      this.logger.warn(`Refresh token User-Agent changed for ${tag}`);
    }
    if (record.ipAddress && context?.ipAddress && record.ipAddress !== context.ipAddress) {
      this.logger.warn(`Refresh token IP changed for ${tag}`);
    }
  }

  private getJwtConfig(kind: 'access' | 'refresh'): {
    secret: string;
    expiresIn: string;
    issuer: string;
    audience: string;
  } {
    const key = JwtConfigKey[kind];
    const fallbackSecret =
      kind === 'access' ? process.env.JWT_ACCESS_TOKEN_SECRET : undefined;
    const fallbackExpires =
      kind === 'access'
        ? process.env.JWT_ACCESS_TOKEN_EXPIRATION_TIME
        : undefined;
    return {
      secret: this.configService.get<string>(key.secret) ?? fallbackSecret ?? '',
      expiresIn:
        this.configService.get<string>(key.expires) ?? fallbackExpires ?? '',
      issuer:
        this.configService.get<string>('JWT_ISSUER') ?? DEFAULT_JWT_ISSUER,
      audience:
        this.configService.get<string>('JWT_AUDIENCE') ?? DEFAULT_JWT_AUDIENCE,
    };
  }
}
