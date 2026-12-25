import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const GUEST_ONLY_ROUTES = ['/login', '/register', '/forgot-password'];
const AUTH_REQUIRED_ROUTES = ['/onboarding'];

const isProduction = process.env.NODE_ENV === 'production';
const isUiReviewBypass =
  process.env.NODE_ENV === 'development' &&
  process.env.NEXT_PUBLIC_UI_REVIEW_MODE === 'true';

function generateCsrfToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function buildCspHeader(): string {
  const wsOrigin = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:3003';
  const connectSources = ["'self'", wsOrigin, 'ws:', 'wss:', 'https:'];
  if (!isProduction) {
    connectSources.push('http://localhost:*', 'http://127.0.0.1:*');
  }

  const scriptSources = isProduction
    ? ["'self'", "'unsafe-inline'"]
    : ["'self'", "'unsafe-inline'", "'unsafe-eval'"];

  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https: http:",
    "media-src 'self' blob: https: http:",
    "font-src 'self' data:",
    `connect-src ${connectSources.join(' ')}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

function applySecurityHeaders(response: NextResponse, correlationId: string, isAdmin: boolean) {
  response.headers.set('X-Correlation-Id', correlationId);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Content-Security-Policy', buildCspHeader());
  response.headers.set(
    'Permissions-Policy',
    'camera=(self), microphone=(self), display-capture=(self), geolocation=()'
  );
  if (isProduction) {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload'
    );
  }
  if (isAdmin) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
}

function ensureCsrfCookie(request: NextRequest, response: NextResponse) {
  if (request.cookies.get('csrfToken')?.value) return;
  response.cookies.set('csrfToken', generateCsrfToken(), {
    httpOnly: false,
    sameSite: 'lax',
    secure: isProduction,
    path: '/',
  });
}

/**
 * Next.js 16 Proxy (replaces deprecated middleware.ts).
 * Handles correlation IDs, CSP/HSTS security headers, CSRF cookie bootstrapping,
 * admin noindex protection, and cookie-level route guards.
 *
 * NOTE: Server-side RBAC/ownership/revocation are ALWAYS enforced in api-gateway & backend services.
 */
function isJwtFresh(token?: string): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === 'number' && payload.exp * 1000 > Date.now() + 5_000;
  } catch {
    return false;
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const correlationId = request.headers.get('x-correlation-id') ?? crypto.randomUUID();
  const accessToken = request.cookies.get('accessToken')?.value;
  const hasAuthCookie = Boolean(
    accessToken || request.cookies.get('refreshToken')?.value
  );
  const hasFreshAccessToken = isJwtFresh(accessToken);
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');

  if (!isUiReviewBypass) {
    if (pathname.startsWith('/admin/') && !hasAuthCookie) {
      const res = NextResponse.redirect(new URL('/admin', request.url));
      applySecurityHeaders(res, correlationId, true);
      ensureCsrfCookie(request, res);
      return res;
    }

    if (hasFreshAccessToken && GUEST_ONLY_ROUTES.some((route) => pathname === route)) {
      const res = NextResponse.redirect(new URL('/', request.url));
      applySecurityHeaders(res, correlationId, isAdmin);
      ensureCsrfCookie(request, res);
      return res;
    }

    if (!hasAuthCookie && AUTH_REQUIRED_ROUTES.some((route) => pathname.startsWith(route))) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      const res = NextResponse.redirect(loginUrl);
      applySecurityHeaders(res, correlationId, isAdmin);
      ensureCsrfCookie(request, res);
      return res;
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-correlation-id', correlationId);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  applySecurityHeaders(response, correlationId, isAdmin);
  ensureCsrfCookie(request, response);
  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?|ico)$).*)',
  ],
};
