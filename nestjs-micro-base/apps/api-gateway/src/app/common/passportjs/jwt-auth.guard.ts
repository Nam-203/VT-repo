import { IS_PUBLIC_KEY, UNAUTHORIZED_CAUSE } from '@libs/common';
import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

interface JwtRequestInfo {
  name?: string;
  expiredAt?: Date;
}

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      const req = context.switchToHttp().getRequest();
      const hasToken = Boolean(
        req?.cookies?.accessToken ||
          req?.headers?.authorization?.startsWith('Bearer ')
      );
      if (hasToken) {
        try {
          await super.canActivate(context);
        } catch {
          // Optional auth on @Public() routes: invalid/expired token stays guest
        }
      }
      return true;
    }
    return (await super.canActivate(context)) as boolean;
  }

  override handleRequest<TUser>(
    err: unknown,
    user: TUser,
    info: JwtRequestInfo
  ): TUser {
    if (err) {
      throw err;
    }
    if (!user) {
      if (info?.name === 'TokenExpiredError') {
        throw new UnauthorizedException(
          {
            message: 'Token đã hết hạn',
            expiredAt: info.expiredAt,
            additionalMessage: 'Please login again to continue.',
          },
          { cause: UNAUTHORIZED_CAUSE.ACCESS_TOKEN.EXPIRED }
        );
      }
      throw new UnauthorizedException({
        message: 'Yêu cầu xác thực',
        additionalMessage: 'Please provide a valid token.',
        cause: UNAUTHORIZED_CAUSE.ACCESS_TOKEN.INVALID,
      });
    }
    return user;
  }
}
