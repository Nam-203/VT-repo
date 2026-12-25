import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore, bindClientStore } from '@/store';
import { setAccessToken } from '@/store/slices/auth.slice';
import {
  __resetRefreshStateForTest,
  axiosClient,
} from '../axios-client';

function makeResponse(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown
): AxiosResponse {
  return {
    data,
    status,
    statusText: String(status),
    headers: {},
    config,
  };
}

describe('axiosClient interceptors', () => {
  beforeEach(() => {
    __resetRefreshStateForTest();
    document.cookie = 'csrfToken=test-csrf-123; path=/';
    const store = makeStore();
    bindClientStore(store);
    store.dispatch(setAccessToken('stale-token'));
    vi.restoreAllMocks();
  });

  it('attaches X-CSRF-Token on POST and omits it on GET', async () => {
    const seen: Array<{ method?: string; csrf?: unknown }> = [];
    const adapter: AxiosAdapter = async (config) => {
      seen.push({
        method: config.method,
        csrf: config.headers?.get('X-CSRF-Token'),
      });
      return makeResponse(config, 200, { data: { ok: true } });
    };
    axiosClient.defaults.adapter = adapter;

    await axiosClient.get('/users/me');
    await axiosClient.post('/posts', { content: 'hi' });

    expect(seen[0]?.csrf).toBeUndefined();
    expect(seen[1]?.csrf).toBe('test-csrf-123');
  });

  it('shares a single refresh-token call for concurrent 401s and retries with new Bearer token', async () => {
    let refreshCalls = 0;
    const retriedAuthHeaders: Array<string | undefined> = [];

    const adapter: AxiosAdapter = async (config) => {
      const auth = config.headers?.get('Authorization') as string | undefined;

      if (config.url === '/auth/refresh-token') {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 20));
        return makeResponse(config, 200, {
          data: { accessToken: 'fresh-token' },
        });
      }

      if (auth === 'Bearer stale-token') {
        throw {
          isAxiosError: true,
          config,
          response: makeResponse(config, 401, {
            errorCode: 'AUTH_TOKEN_EXPIRED',
            message: 'Token expired',
          }),
        };
      }

      retriedAuthHeaders.push(auth);
      return makeResponse(config, 200, { data: { ok: true } });
    };
    axiosClient.defaults.adapter = adapter;

    const [r1, r2] = await Promise.all([
      axiosClient.get('/users/me'),
      axiosClient.get('/notifications'),
    ]);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(refreshCalls).toBe(1);
    expect(retriedAuthHeaders).toEqual(['Bearer fresh-token', 'Bearer fresh-token']);
  });

  it('skips refresh attempt for /auth/login 401 responses', async () => {
    let refreshCalls = 0;
    const adapter: AxiosAdapter = async (config) => {
      if (config.url === '/auth/refresh-token') {
        refreshCalls += 1;
        return makeResponse(config, 200, { data: { accessToken: 'x' } });
      }
      throw {
        isAxiosError: true,
        config,
        response: makeResponse(config, 401, {
          errorCode: 'AUTH_INVALID_CREDENTIALS',
          message: 'Sai mật khẩu',
        }),
      };
    };
    axiosClient.defaults.adapter = adapter;

    await expect(
      axiosClient.post('/auth/login', { identifier: 'a@b.com', password: 'wrong' })
    ).rejects.toMatchObject({ statusCode: 401, errorCode: 'AUTH_INVALID_CREDENTIALS' });

    expect(refreshCalls).toBe(0);
  });
});
