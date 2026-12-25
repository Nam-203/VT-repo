import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { Request } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_EXEMPT_PREFIXES = [
  '/api/v1/webhooks/livekit',
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/auth/verify-otp',
  '/api/v1/auth/resend-otp',
  '/api/v1/auth/verify-forgot-password',
  '/api/v1/auth/resend-forgot-password',
  '/api/v1/auth/2fa/verify-login',
  '/api/v1/auth/passkeys/login/options',
  '/api/v1/auth/passkeys/login/verify',
];

export const CSRF_COOKIE_NAME = 'csrfToken';
export const CSRF_HEADER_NAME = 'x-csrf-token';

/**
 * Double-submit CSRF guard for cookie-authenticated mutations.
 * - Safe methods (GET/HEAD/OPTIONS) always pass.
 * - Signed external webhooks & unauthenticated auth entry routes bypass cookie CSRF.
 * - Bearer-only requests without auth cookies bypass CSRF (non-browser clients).
 * - Requests carrying auth cookies on unsafe methods MUST present a matching X-CSRF-Token header.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      return true;
    }

    const reqPath = (req.originalUrl ?? req.url ?? '').split('?')[0];
    if (CSRF_EXEMPT_PREFIXES.some((prefix) => reqPath === prefix || reqPath.startsWith(`${prefix}/`))) {
      return true;
    }

    const hasAuthCookie = Boolean(
      req.cookies?.accessToken || req.cookies?.refreshToken
    );
    const hasBearerHeader = Boolean(
      req.headers.authorization?.startsWith('Bearer ')
    );

    // Non-browser Bearer clients or unauthenticated public mutations skip cookie CSRF check
    if (!hasAuthCookie || hasBearerHeader) {
      return true;
    }

    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = req.headers[CSRF_HEADER_NAME];

    if (
      typeof cookieToken !== 'string' ||
      typeof headerToken !== 'string' ||
      cookieToken.length < 16 ||
      headerToken.length < 16
    ) {
      throw new ForbiddenException({
        errorCode: 'AUTH_CSRF_INVALID',
        message: 'CSRF token missing or invalid',
      });
    }

    const a = Buffer.from(cookieToken, 'utf8');
    const b = Buffer.from(headerToken, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new ForbiddenException({
        errorCode: 'AUTH_CSRF_INVALID',
        message: 'CSRF token mismatch',
      });
    }

    return true;
  }
}
