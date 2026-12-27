'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { LockKeyhole, ShieldCheck } from 'lucide-react';
import { Card, Skeleton, ThemeToggle } from '@/components/ui';
import { Form, FormInput, FormSubmitButton } from '@/components/form';
import { useZodForm } from '@/hooks/useZodForm';
import { authService } from '@/services/auth.service';
import { adminService } from '@/services/admin.service';
import { useAuth } from '@/hooks/useAuth';
import { isUiReviewMode } from '@/lib/env';
import { ApiError } from '@/lib/http/api-error';
import { twoFactorSchema, type TwoFactorValues } from '@/lib/validations/auth.schema';

const adminLoginSchema = z.object({
  identifier: z.string().trim().email('Nhập email quản trị hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

type AdminLoginValues = z.infer<typeof adminLoginSchema>;

/**
 * Isolated Admin authentication gate.
 * Automatically unlocks when an active ADMIN/SUPER_ADMIN session cookie is valid.
 */
export function AdminAuthGate({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [challengeId, setChallengeId] = React.useState<string | null>(null);

  const sessionQuery = useQuery({
    queryKey: ['admin', 'overview'],
    enabled: !isUiReviewMode && isAuthenticated,
    queryFn: () => adminService.getOverview(),
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const form = useZodForm({
    schema: adminLoginSchema,
    defaultValues: { identifier: '', password: '' },
  });

  const twoFactorForm = useZodForm({
    schema: twoFactorSchema,
    defaultValues: { twoFactorCode: '' },
  });

  const finishAdminAuth = async () => {
    const overview = await adminService.getOverview();
    qc.setQueryData(['admin', 'overview'], overview);
    await qc.invalidateQueries({ queryKey: ['auth', 'me'] });
  };

  const handleAuthError = (err: unknown) => {
    if (err instanceof ApiError) {
      setServerError(
        err.statusCode === 403
          ? 'Tài khoản này không có quyền Quản trị viên.'
          : err.message.trim() || 'Không thể kết nối tới máy chủ xác thực.'
      );
    } else {
      setServerError('Không thể kết nối tới máy chủ xác thực.');
    }
  };

  const onSubmit = async (values: AdminLoginValues) => {
    setServerError(null);
    try {
      const res = await authService.login(values);
      if (res.data?.requires2fa && res.data.challengeId) {
        setChallengeId(res.data.challengeId);
        return;
      }
      await finishAdminAuth();
    } catch (err) {
      handleAuthError(err);
    }
  };

  const onVerify2fa = async (values: TwoFactorValues) => {
    if (!challengeId) return;
    setServerError(null);
    try {
      await authService.verify2faLogin({ challengeId, twoFactorCode: values.twoFactorCode });
      await finishAdminAuth();
    } catch (err) {
      handleAuthError(err);
    }
  };

  if (isUiReviewMode || (isAuthenticated && sessionQuery.isSuccess)) {
    return <>{children}</>;
  }

  if (authLoading || (isAuthenticated && sessionQuery.isLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4">
        <Card className="w-full max-w-md space-y-4 rounded-2xl p-8">
          <Skeleton className="mx-auto h-11 w-11 rounded-2xl" />
          <Skeleton className="mx-auto h-5 w-48" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </Card>
      </div>
    );
  }

  const autoError =
    isAuthenticated && sessionQuery.error instanceof ApiError && sessionQuery.error.statusCode === 403
      ? 'Phiên đăng nhập hiện tại không có quyền Quản trị viên.'
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="flex h-16 items-center justify-end px-4 sm:px-6">
        <ThemeToggle />
      </header>
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md space-y-6 rounded-2xl p-6 sm:p-8 shadow-[var(--shadow-md)]">
          <div className="space-y-2 text-center">
            <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/20">
              {challengeId ? <ShieldCheck className="h-5 w-5" /> : <LockKeyhole className="h-5 w-5" />}
            </span>
            <h1 className="text-xl font-bold tracking-tight">
              {challengeId ? 'Xác thực hai lớp (2FA)' : 'Xác thực Quản trị viên'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {challengeId
                ? 'Nhập mã 6 số TOTP, mã PIN hoặc mã dự phòng (XXXX-XXXX).'
                : 'Khu vực quản trị nội bộ — chỉ dành cho Quản trị viên được phân quyền.'}
            </p>
          </div>

          {(serverError ?? autoError) && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger)]"
            >
              {serverError ?? autoError}
            </div>
          )}

          {challengeId ? (
            <Form form={twoFactorForm} onSubmit={onVerify2fa} className="space-y-4">
              <FormInput
                name="twoFactorCode"
                label="Mã xác thực 2FA / PIN / Mã dự phòng"
                placeholder="123456 hoặc XXXX-XXXX"
                inputMode="text"
                autoFocus
              />
              <FormSubmitButton variant="primary" size="lg" className="w-full rounded-full">
                Xác nhận truy cập
              </FormSubmitButton>
              <button
                type="button"
                onClick={() => {
                  setChallengeId(null);
                  twoFactorForm.reset();
                  setServerError(null);
                }}
                className="block w-full cursor-pointer text-center text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Quay lại bước nhập mật khẩu
              </button>
            </Form>
          ) : (
            <Form form={form} onSubmit={onSubmit} className="space-y-4">
              <FormInput
                name="identifier"
                label="Email quản trị"
                type="email"
                placeholder="admin@domain.vn"
                autoComplete="username"
              />
              <FormInput
                name="password"
                label="Mật khẩu"
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
              />
              <FormSubmitButton variant="primary" size="lg" className="w-full rounded-full">
                Xác thực truy cập
              </FormSubmitButton>
            </Form>
          )}
        </Card>
      </div>
    </div>
  );
}
