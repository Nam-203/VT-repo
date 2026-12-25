import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '@libs/common';
import { Request } from 'express';
import {
  AuthenticatedUser,
  JwtPayload,
  JwtPermission,
  JwtRole,
} from './jwt.types';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly redisService: RedisService
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req: Request) => req?.cookies?.accessToken ?? null,
      ]),
      ignoreExpiration: false,
      secretOrKey: JwtStrategy.resolveSecret(configService),
      algorithms: ['HS256'],
      issuer: configService.get<string>('JWT_ISSUER') ?? 'auth-service',
      audience: configService.get<string>('JWT_AUDIENCE') ?? 'api-gateway',
    });
  }

  private static resolveSecret(configService: ConfigService): string {
    const secret = configService.get<string>('JWT_ACCESS_TOKEN_SECRET');
    if (!secret?.trim()) {
      throw new Error(
        '[JwtStrategy] JWT_ACCESS_TOKEN_SECRET is not configured. Refusing to start with a default secret.'
      );
    }
    if (secret.length < 32) {
      Logger.warn(
        '[JwtStrategy] JWT_ACCESS_TOKEN_SECRET is shorter than 32 characters — consider a longer random secret.',
        JwtStrategy.name
      );
    }
    return secret;
  }

  private static mergePermissions(
    roles: JwtRole[],
    direct: JwtPermission[] = []
  ): JwtPermission[] {
    const all = [...direct, ...roles.flatMap((r) => r.permissions ?? [])];
    const unique = new Map<string, JwtPermission>();
    for (const permission of all) {
      if (permission?.name && !unique.has(permission.name)) {
        unique.set(permission.name, permission);
      }
    }
    return Array.from(unique.values());
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Invalid token type');
    }
    const userId = payload.sub ?? payload.id;
    if (!userId) {
      throw new UnauthorizedException('Invalid token payload');
    }
    const isRevoked = await this.redisService.isAccessTokenRevoked({
      userId,
      familyId: payload.familyId,
      issuedAtSeconds: payload.iat,
    });
    if (isRevoked) {
      throw new UnauthorizedException('Session has been revoked');
    }
    if (payload.status === false) {
      throw new UnauthorizedException(
        'Account is not activated or has been suspended'
      );
    }
    const roles = payload.roles ?? [];
    return {
      userId,
      id: userId,
      email: payload.email,
      username: payload.username ?? payload.name,
      status: payload.status,
      roles,
      isAdmin: roles.some((r) => r.isAdmin),
      role: payload.role ?? roles[0]?.name ?? null,
      permissions: JwtStrategy.mergePermissions(roles, payload.permissions),
      familyId: payload.familyId,
    };
  }
}
