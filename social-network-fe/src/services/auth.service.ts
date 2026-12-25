import { clientEnv } from '@/lib/env';
import { apiRequest } from '@/lib/http/axios-client';
import type { AuthUserProfile } from '@/store/slices/auth.slice';

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  comfirmPassword: string;
}

export interface LoginResponse {
  requires2fa?: boolean;
  challengeId?: string;
  accessToken?: string;
  user?: AuthUserProfile;
}

export interface SessionDeviceItem {
  id: string;
  deviceName?: string;
  userAgent?: string;
  ipAddress?: string;
  lastActiveAt: string;
  createdAt: string;
  isCurrent?: boolean;
}

export interface Enable2faResponse {
  setupUri?: string;
  qrCodeDataUrl?: string;
  secret?: string;
  recoveryCodes?: string[];
}

export interface PasskeyLoginOptionsResponse {
  challengeId: string;
  challenge: string;
  rpId: string;
  timeout?: number;
  allowCredentials?: Array<{ id: string; type: 'public-key' }>;
}

export const authService = {
  login: (payload: LoginPayload) =>
    apiRequest<LoginResponse>('/auth/login', { method: 'POST', data: payload }),

  register: (payload: RegisterPayload) =>
    apiRequest<{ email: string }>('/auth/register', { method: 'POST', data: payload }),

  verifyOtp: (payload: { email: string; otp: string }) =>
    apiRequest('/auth/verify-otp', { method: 'POST', data: payload }),

  resendOtp: (email: string) =>
    apiRequest('/auth/resend-otp', { method: 'POST', data: { email } }),

  verify2faLogin: (payload: { challengeId: string; twoFactorCode: string }) =>
    apiRequest<LoginResponse>('/auth/2fa/verify-login', { method: 'POST', data: payload }),

  forgotPassword: (email: string) =>
    apiRequest<{ token?: string }>('/auth/forgot-password', {
      method: 'POST',
      data: { email },
    }),

  verifyForgotPassword: (payload: { email: string; otp: string; token: string }) =>
    apiRequest('/auth/verify-forgot-password', { method: 'POST', data: payload }),

  resetPassword: (payload: {
    email: string;
    password: string;
    comfirmPassword: string;
    token: string;
    otp: string;
  }) => apiRequest('/auth/reset-password', { method: 'POST', data: payload }),

  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
    comfirmPassword: string;
  }) => apiRequest('/auth/password/change', { method: 'POST', data: payload }),

  refreshToken: () =>
    apiRequest<{ accessToken?: string }>('/auth/refresh-token', {
      method: 'POST',
      data: {},
    }),

  logout: () => apiRequest('/auth/logout', { method: 'POST', data: {} }),

  logoutAll: () => apiRequest('/auth/logout-all', { method: 'POST', data: {} }),

  getSessions: async () =>
    (await apiRequest<SessionDeviceItem[]>('/auth/sessions', { method: 'GET' })).data ?? [],

  revokeSession: (sessionId: string) =>
    apiRequest(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),

  generate2faSetup: (payload: { email: string; type: 'APP' | 'PIN' }) =>
    apiRequest<Enable2faResponse>('/auth/2fa/generate', {
      method: 'POST',
      data: payload,
    }),

  verify2faSetup: (payload: {
    email: string;
    otp: string;
    twoFactorCode: string;
    type: 'APP' | 'PIN';
  }) =>
    apiRequest<{ recoveryCodes?: string[] }>('/auth/2fa/verify-setup', {
      method: 'POST',
      data: payload,
    }),

  requestDisable2fa: (email: string) =>
    apiRequest('/auth/2fa/disable', { method: 'POST', data: { email } }),

  confirmDisable2fa: (payload: { email: string; otp: string }) =>
    apiRequest('/auth/2fa/disable/confirm', { method: 'POST', data: payload }),

  regenerateRecoveryCodes: () =>
    apiRequest<{ recoveryCodes: string[] }>('/auth/2fa/recovery-codes', {
      method: 'POST',
      data: {},
    }),

  passkeyLoginOptions: (email?: string) =>
    apiRequest<PasskeyLoginOptionsResponse>('/auth/passkeys/login/options', {
      method: 'POST',
      data: email ? { email } : {},
    }),

  passkeyLoginVerify: (payload: {
    challengeId: string;
    credentialId: string;
    clientDataJSON?: string;
    authenticatorData?: string;
    signature?: string;
  }) =>
    apiRequest<LoginResponse>('/auth/passkeys/login/verify', {
      method: 'POST',
      data: payload,
    }),

  deleteAccount: (password: string) =>
    apiRequest('/auth/account', { method: 'DELETE', data: { password } }),

  getGoogleAuthUrl: () => `${clientEnv.NEXT_PUBLIC_API_URL}/auth/google`,

  getMe: () => apiRequest<AuthUserProfile>('/users/me', { method: 'GET' }),
};
