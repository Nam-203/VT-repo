import 'server-only';
import { cookies, headers } from 'next/headers';
import { serverEnv } from '@/lib/env.server';
import type { ApiEnvelope } from './api-error';

export interface ServerApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
}

const DEFAULT_TIMEOUT_MS = 10_000;

/**
 * Server-Side Rendering (SSR) API helper.
 *
 * IMPORTANT:
 * - Never calls `POST /auth/refresh-token` inside a Server Component because RSC
 *   cannot propagate `Set-Cookie` headers back to the browser. Rotating refresh
 *   tokens inside RSC triggers backend reuse detection and revokes the session.
 * - Expired access tokens return status 401 so the client Axios single-flight
 *   interceptor refreshes cleanly in the browser and persists rotated cookies.
 */
export async function serverApiRequest<T>(
  path: string,
  options?: { revalidate?: number | false; timeoutMs?: number }
): Promise<ServerApiResult<T>> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const cookieHeader = cookieStore.toString();
  const correlationId = headerStore.get('x-correlation-id');

  const reqHeaders: Record<string, string> = {};
  if (cookieHeader) reqHeaders.Cookie = cookieHeader;
  if (correlationId) reqHeaders['X-Correlation-Id'] = correlationId;

  const signal = AbortSignal.timeout(options?.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  try {
    const fetchOpts: RequestInit & { next?: { revalidate: number | false } } = {
      method: 'GET',
      headers: reqHeaders,
      signal,
      cache: options?.revalidate === undefined ? 'no-store' : undefined,
      ...(options?.revalidate !== undefined
        ? { next: { revalidate: options.revalidate } }
        : {}),
    };

    const res = await fetch(`${serverEnv.BACKEND_API_URL}/api/v1${path}`, fetchOpts);

    if (!res.ok) {
      if (res.status >= 500 && process.env.NODE_ENV === 'development') {
        console.warn(`[serverApiRequest] ${res.status} GET ${path}`);
      }
      return { ok: false, status: res.status, data: null };
    }

    const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
    return { ok: true, status: res.status, data: json?.data ?? null };
  } catch (err) {
    if (process.env.NODE_ENV === 'development') {
      const reason = err instanceof Error ? err.message : 'Unknown error';
      console.warn(`[serverApiRequest] Network error GET ${path}: ${reason}`);
    }
    return { ok: false, status: 503, data: null };
  }
}

export async function serverApiGet<T>(
  path: string,
  options?: { revalidate?: number | false; timeoutMs?: number }
): Promise<T | null> {
  const result = await serverApiRequest<T>(path, options);
  return result.ok ? result.data : null;
}
