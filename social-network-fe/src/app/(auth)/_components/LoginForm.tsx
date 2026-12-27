'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { Form, FormInput, FormSubmitButton } from '@/components/form';
import { useZodForm } from '@/hooks/useZodForm';
import { authService } from '@/services/auth.service';
import { ApiError } from '@/lib/http/api-error';
import { arrayBufferToBase64Url, base64UrlToUint8Array } from '@/lib/webauthn';
import {
  loginSchema,
  twoFactorSchema,
  type LoginValues,
  type TwoFactorValues,
} from '@/lib/validations/auth.schema';
import { useAppDispatch } from '@/store/hooks';
import { setAuth } from '@/store/slices/auth.slice';
import { useToast } from '@/hooks/useToast';

function getSafeNextPath(): string {
  if (typeof window === 'undefined') return '/';
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') && next !== '/login' ? next : '/';
}

export function LoginForm() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const qc = useQueryClient();
  const toast = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [challengeId, setChallengeId] = React.useState<string | null>(null);
  const [passkeyLoading, setPasskeyLoading] = React.useState(false);

  const loginForm = useZodForm({
    schema: loginSchema,
    defaultValues: { identifier: '', password: '' },
  });

  const twoFactorForm = useZodForm({
    schema: twoFactorSchema,
    defaultValues: { twoFactorCode: '' },
  });

  const loginMutation = useMutation({
    mutationFn: authService.login,
    onSuccess: (res) => {
      if (res.data?.requires2fa && res.data.challengeId) {
        setChallengeId(res.data.challengeId);
        return;
      }
      if (res.data?.user || res.data?.accessToken) {
        dispatch(setAuth({ user: res.data.user ?? null, accessToken: res.data.accessToken ?? null }));
      }
      qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success('Đăng nhập thành công');
      router.push(getSafeNextPath());
      router.refresh();
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError && err.message.trim()
          ? err.message
          : 'Không thể kết nối tới máy chủ. Vui lòng thử lại.';
      setServerError(msg);
    },
  });

  const twoFactorMutation = useMutation({
    mutationFn: authService.verify2faLogin,
    onSuccess: (res) => {
      if (res.data?.user || res.data?.accessToken) {
        dispatch(setAuth({ user: res.data.user ?? null, accessToken: res.data.accessToken ?? null }));
      }
      qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success('Xác thực 2FA thành công');
      router.push(getSafeNextPath());
      router.refresh();
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError && err.message.trim()
          ? err.message
          : 'Mã xác thực 2FA không hợp lệ.';
      setServerError(msg);
    },
  });

  const onSubmit = (values: LoginValues) => {
    setServerError(null);
    loginMutation.mutate(values);
  };

  const onVerify2fa = (values: TwoFactorValues) => {
    if (!challengeId) return;
    setServerError(null);
    twoFactorMutation.mutate({ challengeId, twoFactorCode: values.twoFactorCode });
  };

  const handlePasskeyLogin = async () => {
    if (
      typeof window === 'undefined' ||
      !('PublicKeyCredential' in window) ||
      !navigator.credentials?.get
    ) {
      toast.info('Trình duyệt hiện tại chưa hỗ trợ WebAuthn/Passkeys');
      return;
    }
    setServerError(null);
    setPasskeyLoading(true);
    try {
      const identifier = loginForm.getValues('identifier').trim();
      const optRes = await authService.passkeyLoginOptions(
        identifier.includes('@') ? identifier : undefined
      );
      const opts = optRes.data;
      if (!opts?.challenge || !opts.challengeId) {
        throw new Error('Không nhận được challenge Passkey');
      }
      const assertion = (await navigator.credentials.get({
        publicKey: {
          challenge: base64UrlToUint8Array(opts.challenge),
          rpId: opts.rpId,
          timeout: opts.timeout ?? 60_000,
          userVerification: 'preferred',
          allowCredentials: (opts.allowCredentials ?? []).map((c) => ({
            id: base64UrlToUint8Array(c.id),
            type: 'public-key' as const,
          })),
        },
      })) as PublicKeyCredential | null;
      if (!assertion) {
        toast.info('Đã hủy đăng nhập bằng Passkey');
        return;
      }
      const response = assertion.response as AuthenticatorAssertionResponse;
      await authService.passkeyLoginVerify({
        challengeId: opts.challengeId,
        credentialId: assertion.id,
        clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
        authenticatorData: arrayBufferToBase64Url(response.authenticatorData),
        signature: arrayBufferToBase64Url(response.signature),
      });
      await qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success('Đăng nhập Passkey thành công');
      router.push(getSafeNextPath());
      router.refresh();
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Đăng nhập bằng Passkey thất bại.'
      );
    } finally {
      setPasskeyLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md space-y-6 rounded-2xl p-6 sm:p-8 shadow-[var(--shadow-md)]">
      {challengeId ? (
        <Form form={twoFactorForm} onSubmit={onVerify2fa} className="space-y-5">
          <div className="space-y-2 text-center">
            <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h1 className="text-xl font-bold tracking-tight">Xác thực hai lớp (2FA)</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Nhập mã 6 số TOTP, mã PIN hoặc mã dự phòng (XXXX-XXXX).
            </p>
          </div>
          {serverError && (
            <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger)]">
              {serverError}
            </div>
          )}
          <FormInput
            name="twoFactorCode"
            label="Mã xác thực 2FA / PIN / Mã dự phòng"
            placeholder="123456 hoặc XXXX-XXXX"
            inputMode="text"
            autoFocus
          />
          <FormSubmitButton
            variant="primary"
            size="lg"
            loading={twoFactorMutation.isPending}
            className="w-full rounded-full"
          >
            Xác nhận đăng nhập
          </FormSubmitButton>
          <button
            type="button"
            onClick={() => {
              setChallengeId(null);
              twoFactorForm.reset();
              setServerError(null);
            }}
            className="block w-full text-center text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Quay lại bước nhập mật khẩu
          </button>
        </Form>
      ) : (
        <>
          <div className="space-y-2 text-center">
            <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-base font-bold text-white shadow-xs">
              VT
            </span>
            <h1 className="text-2xl font-bold tracking-tight">Đăng nhập Vòng Tròn</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Chào mừng bạn quay lại cuộc trò chuyện
            </p>
          </div>
          {serverError && (
            <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger)]">
              {serverError}
            </div>
          )}
          <Form form={loginForm} onSubmit={onSubmit} className="space-y-4">
            <FormInput
              name="identifier"
              label="Email hoặc số điện thoại"
              placeholder="ban@example.com"
              autoComplete="username"
            />
            <div className="space-y-1">
              <FormInput
                name="password"
                label="Mật khẩu"
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
              />
              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                >
                  Quên mật khẩu?
                </Link>
              </div>
            </div>
            <FormSubmitButton
              variant="primary"
              size="lg"
              loading={loginMutation.isPending}
              className="w-full rounded-full"
            >
              Đăng nhập
            </FormSubmitButton>
          </Form>
          <div className="relative flex items-center justify-center">
            <span className="w-full border-t border-[var(--border-subtle)]" />
            <span className="absolute bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-muted)]">
              hoặc
            </span>
          </div>
          <div className="space-y-2.5">
            <Button
              type="button"
              variant="outline"
              size="lg"
              loading={passkeyLoading}
              onClick={() => void handlePasskeyLogin()}
              className="w-full rounded-full"
            >
              <KeyRound className="h-4 w-4 text-[var(--accent-primary)]" />
              Đăng nhập bằng Passkey
            </Button>
            <a
              href={authService.getGoogleAuthUrl()}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                <path fill="#4285F4" d="M21.8 12.23c0-.71-.06-1.4-.18-2.05H12v3.88h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.48Z" />
                <path fill="#34A853" d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.92-1.8-5.73-4.22H2.86v2.64A10 10 0 0 0 12 22Z" />
                <path fill="#FBBC05" d="M6.27 13.72a6 6 0 0 1 0-3.44V7.64H2.86a10 10 0 0 0 0 8.72l3.41-2.64Z" />
                <path fill="#EA4335" d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 3.01 14.76 2 12 2a10 10 0 0 0-9.14 5.64l3.41 2.64C7.08 7.86 9.34 6.06 12 6.06Z" />
              </svg>
              Tiếp tục với Google
            </a>
          </div>
          <p className="text-center text-sm text-[var(--text-secondary)]">
            Chưa có tài khoản?{' '}
            <Link href="/register" className="font-semibold text-[var(--accent-primary)] hover:underline">
              Tạo tài khoản ngay
            </Link>
          </p>
        </>
      )}
    </Card>
  );
}
