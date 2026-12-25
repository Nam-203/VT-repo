import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import * as crypto from 'node:crypto';
import {
  LogoutAllDevicesPayload,
  LogoutByDevicePayload,
  LogoutUserPayload,
  Permission,
  RedisService,
  RefreshToken,
  RefreshTokenPayload,
  Role,
  TokenService,
  TResult,
  User,
} from '@libs/common';
import { TokenPair } from '../common/auth.types';

@Injectable()
export class AuthSessionService {
  constructor(
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    private readonly tokenService: TokenService,
    private readonly redisService: RedisService
  ) {}

  async createSessionTokens(
    user: User,
    ipAddress: string,
    userAgent: string
  ): Promise<TokenPair> {
    const familyId = crypto.randomUUID();
    const payload = this.buildAccessTokenPayload(user);
    const accessToken = await this.tokenService.generateToken({
      ...payload,
      familyId,
    });
    const refreshToken = await this.tokenService.generateRefreshToken(
      payload,
      ipAddress,
      userAgent,
      familyId
    );
    return { accessToken, refreshToken };
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    await this.refreshTokenRepository.update(
      { userId, revoked: false },
      { revoked: true }
    );
    await this.redisService.markUserSessionsRevoked(
      userId,
      this.tokenService.getAccessTokenTtlSeconds()
    );
  }

  async logoutCurrentSession(payload: LogoutUserPayload): Promise<TResult> {
    const { refreshToken, userId } = payload;
    const tokenHash = this.tokenService.hashToken(refreshToken);
    const session = await this.refreshTokenRepository.findOne({
      where: { token: tokenHash },
    });
    if (!session) throw new BadRequestException('Refresh token not found');
    if (session.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to revoke this refresh token'
      );
    }
    const ttlSeconds = this.tokenService.getAccessTokenTtlSeconds();
    if (session.familyId) {
      const result = await this.refreshTokenRepository.update(
        { familyId: session.familyId, userId, revoked: false },
        { revoked: true }
      );
      await this.redisService.markFamilyRevoked(session.familyId, ttlSeconds);
      if (session.revoked && result.affected === 0) {
        throw new BadRequestException('Token already revoked');
      }
      return { status: 'success', message: 'Logged out successfully' };
    }
    if (session.revoked) throw new BadRequestException('Token already revoked');
    session.revoked = true;
    await this.refreshTokenRepository.save(session);
    await this.redisService.markUserSessionsRevoked(userId, ttlSeconds);
    return { status: 'success', message: 'Logged out successfully' };
  }

  /** Revokes every active refresh token of the authenticated user. */
  async logoutAllDevices(payload: LogoutAllDevicesPayload): Promise<TResult> {
    const { userId } = payload;
    if (!userId) throw new BadRequestException('User ID is required');
    await this.revokeAllUserSessions(userId);
    return { status: 'success', message: 'All devices logged out' };
  }

  /** Revokes an entire device session family belonging to the authenticated user. */
  async logoutDeviceSession(payload: LogoutByDevicePayload): Promise<TResult> {
    const { userId, tokenId } = payload;
    if (!userId || !tokenId) {
      throw new BadRequestException('User ID and token ID are required');
    }
    const session = await this.refreshTokenRepository.findOne({
      where: [
        { id: tokenId, userId },
        { familyId: tokenId, userId },
      ],
    });
    if (!session) throw new BadRequestException('Device session not found');
    const ttlSeconds = this.tokenService.getAccessTokenTtlSeconds();
    if (session.familyId) {
      await this.refreshTokenRepository.update(
        { familyId: session.familyId, userId, revoked: false },
        { revoked: true }
      );
      await this.redisService.markFamilyRevoked(session.familyId, ttlSeconds);
      return { status: 'success', message: 'Device logged out successfully' };
    }
    session.revoked = true;
    await this.refreshTokenRepository.save(session);
    await this.redisService.markUserSessionsRevoked(userId, ttlSeconds);
    return { status: 'success', message: 'Device logged out successfully' };
  }

  async rotateAccessToken(payload: RefreshTokenPayload): Promise<TResult> {
    const tokens = await this.tokenService.refresh(payload.refreshToken, {
      ipAddress: payload.ipAddress,
      userAgent: payload.userAgent,
    });
    return {
      status: 'success',
      message: 'New access token generated',
      data: tokens,
    };
  }

  async rotateRefreshToken(payload: RefreshTokenPayload): Promise<TResult> {
    const tokens = await this.tokenService.refresh(payload.refreshToken, {
      ipAddress: payload.ipAddress,
      userAgent: payload.userAgent,
    });
    return {
      status: 'success',
      message: 'Token refreshed successfully',
      data: tokens,
    };
  }

  async listActiveSessions(userId: string, currentFamilyId?: string) {
    const rows = await this.refreshTokenRepository.find({
      where: { userId, revoked: false, expiresAt: MoreThan(new Date()) },
      order: { updatedAt: 'DESC' },
      take: 30,
    });
    return rows.map((row) => ({
      id: row.familyId ?? row.id,
      deviceName: row.userAgent ? row.userAgent.slice(0, 80) : 'Thiết bị trình duyệt',
      userAgent: row.userAgent ?? 'unknown',
      ipAddress: row.ipAddress ?? null,
      lastActiveAt: row.updatedAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      isCurrent: Boolean(currentFamilyId && row.familyId === currentFamilyId),
    }));
  }

  private buildAccessTokenPayload(user: User) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      status: user.status,
      roles:
        user.roles?.map((role: Role) => ({
          id: role.id.toString(),
          name: role.name,
          isAdmin: role.isAdmin,
          permissions:
            role.permissions?.map((permission: Permission) => ({
              id: permission.id.toString(),
              name: permission.name,
            })) || [],
        })) || [],
    };
  }
}
