'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { MailCheck } from 'lucide-react';
import { Card } from '@/components/ui';
import { Form, FormInput, FormSubmitButton } from '@/components/form';
import { useZodForm } from '@/hooks/useZodForm';
import { authService } from '@/services/auth.service';
import { ApiError } from '@/lib/http/api-error';
import { verifyEmailSchema, type VerifyEmailValues } from '@/lib/validations/auth.schema';
import { useToast } from '@/hooks/useToast';

export function VerifyEmailForm() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [cooldown, setCooldown] = React.useState(0);

  const form = useZodForm({
    schema: verifyEmailSchema,
    defaultValues: {
      email: params.get('email') ?? '',
      otp: '',
    },
  });

  const emailValue = form.watch('email');

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const verifyMutation = useMutation({
    mutationFn: authService.verifyOtp,
    onSuccess: () => {
      toast.success('Xác minh email thành công — vui lòng đăng nhập');
      router.push('/login?next=/onboarding');
    },
    onError: (err) => {
      setServerError(err instanceof ApiError ? err.message : 'Mã OTP không đúng hoặc đã hết hạn.');
    },
  });

  const resendMutation = useMutation({
    mutationFn: authService.resendOtp,
    onSuccess: () => {
      setCooldown(60);
      toast.info('Đã gửi lại mã OTP');
    },
    onError: (err) => {
      setServerError(err instanceof ApiError ? err.message : 'Không thể gửi lại mã OTP.');
    },
  });

  const onSubmit = (values: VerifyEmailValues) => {
    setServerError(null);
    verifyMutation.mutate(values);
  };

  return (
    <Card className="w-full max-w-md space-y-6 rounded-2xl p-6 sm:p-8 shadow-[var(--shadow-md)]">
      <div className="space-y-2 text-center">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
          <MailCheck className="h-6 w-6" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Xác minh email</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Nhập mã OTP được gửi tới hộp thư của bạn để kích hoạt tài khoản.
        </p>
      </div>
      {serverError && (
        <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger)]">
          {serverError}
        </div>
      )}
      <Form form={form} onSubmit={onSubmit} className="space-y-4">
        <FormInput name="email" label="Email đăng ký" type="email" placeholder="ban@example.com" />
        <FormInput name="otp" label="Mã xác minh OTP" inputMode="numeric" placeholder="Nhập 6 chữ số" />
        <FormSubmitButton variant="primary" size="lg" loading={verifyMutation.isPending} className="w-full rounded-full">
          Xác nhận kích hoạt
        </FormSubmitButton>
      </Form>
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <button
          type="button"
          disabled={cooldown > 0 || !emailValue?.trim() || resendMutation.isPending}
          onClick={() => resendMutation.mutate(emailValue.trim())}
          className="font-semibold text-[var(--accent-primary)] hover:underline disabled:opacity-50 cursor-pointer"
        >
          {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã OTP'}
        </button>
        <Link href="/login" className="hover:underline">Quay lại đăng nhập</Link>
      </div>
    </Card>
  );
}
