'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { Card, Input } from '@/components/ui';
import { Form, FormInput, FormSubmitButton } from '@/components/form';
import { useZodForm } from '@/hooks/useZodForm';
import { authService } from '@/services/auth.service';
import { ApiError } from '@/lib/http/api-error';
import {
  forgotPasswordEmailSchema,
  forgotPasswordOtpSchema,
  resetPasswordSchema,
} from '@/lib/validations/auth.schema';
import { useToast } from '@/hooks/useToast';

type Step = 'email' | 'otp' | 'reset';

export function ForgotPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const initialEmail = params.get('email') ?? '';
  const initialToken = params.get('token') ?? '';
  const [step, setStep] = React.useState<Step>(
    initialEmail && initialToken ? 'otp' : 'email'
  );
  const [verifiedEmail, setVerifiedEmail] = React.useState(initialEmail);
  const [token, setToken] = React.useState(initialToken);
  const [verifiedOtp, setVerifiedOtp] = React.useState('');
  const [serverError, setServerError] = React.useState<string | null>(null);

  const emailForm = useZodForm({
    schema: forgotPasswordEmailSchema,
    defaultValues: { email: initialEmail },
  });

  const otpForm = useZodForm({
    schema: forgotPasswordOtpSchema,
    defaultValues: { otp: '' },
  });

  const resetForm = useZodForm({
    schema: resetPasswordSchema,
    defaultValues: { password: '', comfirmPassword: '' },
  });

  const forgotMutation = useMutation({
    mutationFn: authService.forgotPassword,
    onSuccess: (res, email) => {
      setVerifiedEmail(email);
      if (res.data?.token) setToken(res.data.token);
      setStep('otp');
      toast.info('Đã gửi mã khôi phục về email của bạn');
    },
    onError: (err) => setServerError(err instanceof ApiError ? err.message : 'Không thể gửi yêu cầu khôi phục.'),
  });

  const verifyMutation = useMutation({
    mutationFn: authService.verifyForgotPassword,
    onSuccess: (_res, vars) => {
      setVerifiedOtp(vars.otp);
      setStep('reset');
    },
    onError: (err) => setServerError(err instanceof ApiError ? err.message : 'Mã OTP không đúng.'),
  });

  const resetMutation = useMutation({
    mutationFn: authService.resetPassword,
    onSuccess: () => {
      toast.success('Đã đặt lại mật khẩu thành công');
      router.push('/login');
    },
    onError: (err) => setServerError(err instanceof ApiError ? err.message : 'Không thể đặt lại mật khẩu.'),
  });

  return (
    <Card className="w-full max-w-md space-y-6 rounded-2xl p-6 sm:p-8 shadow-[var(--shadow-md)]">
      <div className="space-y-2 text-center">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
          <KeyRound className="h-6 w-6" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Khôi phục mật khẩu</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {step === 'email' && 'Bước 1/3: Nhập email tài khoản của bạn'}
          {step === 'otp' && 'Bước 2/3: Nhập mã OTP từ hộp thư'}
          {step === 'reset' && 'Bước 3/3: Đặt mật khẩu mới an toàn'}
        </p>
      </div>
      {serverError && (
        <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger)]">
          {serverError}
        </div>
      )}
      {step === 'email' && (
        <Form
          form={emailForm}
          onSubmit={(values) => {
            setServerError(null);
            forgotMutation.mutate(values.email);
          }}
          className="space-y-4"
        >
          <FormInput name="email" label="Email tài khoản" type="email" autoComplete="email" placeholder="ban@example.com" />
          <FormSubmitButton loading={forgotMutation.isPending} size="lg" className="w-full rounded-full">
            Gửi mã khôi phục
          </FormSubmitButton>
        </Form>
      )}
      {step === 'otp' && (
        <Form
          form={otpForm}
          onSubmit={(values) => {
            const trimmedToken = token.trim();
            if (!trimmedToken) {
              setServerError('Vui lòng bấm vào liên kết trong email hoặc dán token khôi phục.');
              return;
            }
            setServerError(null);
            verifyMutation.mutate({ email: verifiedEmail, otp: values.otp, token: trimmedToken });
          }}
          className="space-y-4"
        >
          {!initialToken && (
            <div className="space-y-2">
              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
                Hãy bấm trực tiếp vào liên kết trong email khôi phục, hoặc dán mã token từ liên kết vào ô bên dưới.
              </p>
              <Input
                label="Token khôi phục"
                placeholder="Dán token từ liên kết trong email"
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
            </div>
          )}
          <FormInput name="otp" label="Mã OTP" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" />
          <FormSubmitButton loading={verifyMutation.isPending} size="lg" className="w-full rounded-full">
            Xác minh OTP
          </FormSubmitButton>
        </Form>
      )}
      {step === 'reset' && (
        <Form
          form={resetForm}
          onSubmit={(values) => {
            setServerError(null);
            resetMutation.mutate({
              email: verifiedEmail,
              otp: verifiedOtp,
              password: values.password,
              comfirmPassword: values.comfirmPassword,
              token: token.trim(),
            });
          }}
          className="space-y-4"
        >
          <FormInput name="password" label="Mật khẩu mới" type="password" placeholder="Tối thiểu 8 ký tự" autoComplete="new-password" />
          <FormInput name="comfirmPassword" label="Nhập lại mật khẩu mới" type="password" placeholder="••••••••" autoComplete="new-password" />
          <FormSubmitButton loading={resetMutation.isPending} size="lg" className="w-full rounded-full">
            Lưu mật khẩu mới
          </FormSubmitButton>
        </Form>
      )}
      <p className="text-center text-sm text-[var(--text-secondary)]">
        <Link href="/login" className="font-semibold text-[var(--accent-primary)] hover:underline">
          ← Quay lại đăng nhập
        </Link>
      </p>
    </Card>
  );
}
