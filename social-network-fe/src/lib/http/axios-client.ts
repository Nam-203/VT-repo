import axios, {
  type AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
import { clientEnv } from '@/lib/env';
import { getClientStore } from '@/store';
import { clearAuth, setAccessToken } from '@/store/slices/auth.slice';
import { ApiError, type ApiEnvelope } from './api-error';
import {
  clearClientSessionExp,
  isSessionExpiringSoon,
  readCsrfToken,
  readSessionExp,
} from './session-expiry';

export { readSessionExp, isSessionExpiringSoon };

const BASE_URL =
  typeof window === 'undefined'
    ? 'http://localhost:3000/api/v1'
    : clientEnv.NEXT_PUBLIC_API_URL;

const SAFE_METHODS = new Set(['get', 'head', 'options']);
const AUTH_SKIP_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh-token',
  '/auth/access-token',
  '/auth/logout',
  '/auth/2fa/verify-login',
  '/auth/passkeys/login',
  '/auth/forgot-password',
  '/auth/verify-forgot-password',
  '/auth/resend-forgot-password',
  '/auth/reset-password',
  '/auth/verify-otp',
  '/auth/resend-otp',
];

function generateCorrelationId(): string | null {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return null;
}

function isAuthSkipPath(url = ''): boolean {
  return AUTH_SKIP_REFRESH_PATHS.some((p) => url.startsWith(p));
}

function applyRefreshedAuthHeader(config: RetryableConfig, nextToken?: string): void {
  if (!config.headers) return;
  if (nextToken) {
    config.headers.set('Authorization', `Bearer ${nextToken}`);
  } else {
    // Drop stale Bearer token so backend falls back cleanly to rotated HttpOnly cookie
    config.headers.delete('Authorization');
  }
}

export const axiosClient = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Single-flight promise shared by request interceptor (proactive refresh),
// 401 response interceptor (reactive fallback), and useAuth keep-alive timer.
let activeRefreshPromise: Promise<string | undefined> | null = null;

export function __resetRefreshStateForTest(): void {
  activeRefreshPromise = null;
}

function broadcastAuthRefresh(): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('vongtron-auth');
      ch.postMessage({ type: 'refreshed', at: Date.now() });
      ch.close();
    }
  } catch {
    // ignore unsupported environments (e.g. older browsers/tests)
  }
}

export function refreshAccessTokenSingleFlight(): Promise<string | undefined> {
  if (activeRefreshPromise) return activeRefreshPromise;

  const executeRefresh = async (): Promise<string | undefined> => {
    // If another tab refreshed while we waited for the Web Lock, reuse its cookie
    const hasLocks =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.locks && typeof navigator.locks.request === 'function');
    if (hasLocks && !isSessionExpiringSoon(30_000)) {
      return getClientStore()?.getState().auth.accessToken ?? undefined;
    }

    const refreshHeaders: Record<string, string> = {};
    const csrf = readCsrfToken();
    if (csrf) refreshHeaders['X-CSRF-Token'] = csrf;

    try {
      const refreshRes = await axiosClient.post<ApiEnvelope<{ accessToken?: string }>>(
        '/auth/refresh-token',
        {},
        { headers: refreshHeaders }
      );
      const nextToken = refreshRes.data?.data?.accessToken;
      const store = getClientStore();
      if (store && nextToken) {
        store.dispatch(setAccessToken(nextToken));
      }
      broadcastAuthRefresh();
      return nextToken;
    } catch (refreshError: unknown) {
      clearClientSessionExp();
      const store = getClientStore();
      store?.dispatch(clearAuth());
      const normalized =
        refreshError instanceof ApiError
          ? refreshError
          : axios.isAxiosError(refreshError)
            ? normalizeAxiosError(refreshError)
            : new ApiError(401, 'AUTH_TOKEN_REVOKED', 'Phiên đăng nhập đã hết hạn');
      throw normalized;
    }
  };

  const runWithCrossTabLock = (): Promise<string | undefined> => {
    if (
      typeof navigator !== 'undefined' &&
      navigator.locks &&
      typeof navigator.locks.request === 'function'
    ) {
      return navigator.locks.request('vongtron-auth-refresh', executeRefresh);
    }
    return executeRefresh();
  };

  activeRefreshPromise = runWithCrossTabLock().finally(() => {
    activeRefreshPromise = null;
  });

  return activeRefreshPromise;
}

/** Proactively refreshes the accessToken cookie when near or past expiry. */
export async function ensureFreshSession(bufferMs = 60_000): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!isSessionExpiringSoon(bufferMs)) return;
  await refreshAccessTokenSingleFlight().catch(() => undefined);
}

axiosClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const url = config.url ?? '';
  if (typeof window !== 'undefined' && !isAuthSkipPath(url) && isSessionExpiringSoon(60_000)) {
    await refreshAccessTokenSingleFlight().catch(() => undefined);
  }

  const method = (config.method ?? 'get').toLowerCase();
  if (!SAFE_METHODS.has(method)) {
    const csrf = readCsrfToken();
    if (csrf) {
      config.headers.set('X-CSRF-Token', csrf);
    }
  }

  if (typeof window !== 'undefined' && !config.headers.has('X-Correlation-Id')) {
    const correlationId = generateCorrelationId();
    if (correlationId) {
      config.headers.set('X-Correlation-Id', correlationId);
    }
  }

  // Optional in-memory access token from Redux (HttpOnly cookie remains primary)
  const store = getClientStore();
  const inMemoryToken = store?.getState().auth.accessToken;
  if (inMemoryToken && !config.headers.has('Authorization')) {
    config.headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  return config;
});

type RetryableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

function normalizeAxiosError(error: AxiosError): ApiError {
  const status = error.response?.status ?? 500;
  const body = error.response?.data as
    | { errorCode?: string; message?: string | string[] }
    | undefined;
  const rawMessage = body?.message;
  const joined = Array.isArray(rawMessage)
    ? rawMessage.join('; ')
    : rawMessage;
  const message =
    joined && joined.trim()
      ? joined.trim()
      : status >= 500
        ? 'Máy chủ đang tạm thời gián đoạn. Vui lòng thử lại sau.'
        : 'Không thể kết nối tới máy chủ. Vui lòng thử lại.';
  return new ApiError(status, body?.errorCode ?? 'REQUEST_FAILED', message);
}

axiosClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalConfig = error.config as RetryableConfig | undefined;
    const status = error.response?.status;
    const url = originalConfig?.url ?? '';

    const store = getClientStore();
    const hasSessionHint =
      readSessionExp() !== null ||
      Boolean(store?.getState().auth.user) ||
      Boolean(store?.getState().auth.accessToken);

    const shouldAttemptRefresh =
      typeof window !== 'undefined' &&
      status === 401 &&
      hasSessionHint &&
      originalConfig &&
      !originalConfig._retry &&
      !isAuthSkipPath(url);

    if (!shouldAttemptRefresh) {
      return Promise.reject(normalizeAxiosError(error));
    }

    originalConfig._retry = true;
    const nextToken = await refreshAccessTokenSingleFlight();
    applyRefreshedAuthHeader(originalConfig, nextToken);
    return axiosClient(originalConfig);
  }
);

export async function apiRequest<T>(
  path: string,
  config: AxiosRequestConfig = {}
): Promise<ApiEnvelope<T>> {
  const res = await axiosClient.request<ApiEnvelope<T>>({
    url: path,
    ...config,
  });
  return res.data;
}
