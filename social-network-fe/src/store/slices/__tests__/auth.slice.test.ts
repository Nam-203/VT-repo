import { beforeEach, describe, expect, it } from 'vitest';
import authReducer, {
  clearAuth,
  setAccessToken,
  setAuth,
  type AuthUserProfile,
} from '../auth.slice';

const mockUser: AuthUserProfile = {
  id: 'u-1',
  email: 'minh@vongtron.vn',
  username: 'minh_dev',
  displayName: 'Minh Nguyễn',
  roles: [{ name: 'USER', isAdmin: false }],
};

describe('authSlice', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stores user and in-memory accessToken without writing to localStorage', () => {
    const next = authReducer(
      undefined,
      setAuth({ user: mockUser, accessToken: 'mem-jwt-token' })
    );

    expect(next.user).toEqual(mockUser);
    expect(next.accessToken).toBe('mem-jwt-token');
    expect(localStorage.length).toBe(0);
  });

  it('updates accessToken via setAccessToken', () => {
    const initial = authReducer(undefined, setAuth({ user: mockUser }));
    const updated = authReducer(initial, setAccessToken('rotated-token'));

    expect(updated.accessToken).toBe('rotated-token');
    expect(updated.user).toEqual(mockUser);
    expect(localStorage.length).toBe(0);
  });

  it('clears user and accessToken on clearAuth', () => {
    const initial = authReducer(
      undefined,
      setAuth({ user: mockUser, accessToken: 'mem-jwt-token' })
    );
    const cleared = authReducer(initial, clearAuth());

    expect(cleared.user).toBeNull();
    expect(cleared.accessToken).toBeNull();
  });
});
