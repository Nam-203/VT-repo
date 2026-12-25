import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

export interface RequestUser {
  userId: string;
  id?: string;
  username?: string;
  role?: string;
  permissions?: string[];
  [key: string]: unknown;
}

/**
 * Extracts the authenticated user or a specific property (e.g. 'userId')
 * from the request, safely checking `userId`, `id`, or `sub`.
 */
export const CurrentUser = createParamDecorator(
  (prop: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    if (prop === 'userId' || prop === 'id') {
      const id = user.userId ?? user.id ?? user.sub;
      if (!id) {
        throw new UnauthorizedException('Invalid user ID in session');
      }
      return id;
    }
    return prop ? user[prop] : user;
  }
);

/**
 * Extracts the authenticated user on `@Public()` routes when present,
 * returning `undefined` instead of throwing when unauthenticated.
 */
export const OptionalUser = createParamDecorator(
  (prop: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;
    if (!user) return undefined;
    if (prop === 'userId' || prop === 'id') {
      return user.userId ?? user.id ?? user.sub;
    }
    return prop ? user[prop] : user;
  }
);

