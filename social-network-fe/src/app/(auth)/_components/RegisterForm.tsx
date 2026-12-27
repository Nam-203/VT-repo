'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Card } from '@/components/ui';
import { Form, FormInput, FormSubmitButton } from '@/components/form';
import { useZodForm } from '@/hooks/useZodForm';
import { authService } from '@/services/auth.service';
import { ApiError } from '@/lib/http/api-error';
import { registerSchema, type RegisterValues } from '@/lib/validations/auth.schema';
import { useToast } from '@/hooks/useToast';

export function RegisterForm() {
  const router = useRouter();
  const toast = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const form = useZodForm({
    schema: registerSchema,
    defaultValues: { name: '', email: '', password: '', comfirmPassword: '' },
  });

  const registerMutation = useMutation({
    mutationFn: authService.register,
    onSuccess: (_res, vars) => {
      toast.success('Đã gửi mã OTP xác minh', `Kiểm tra hộp thư ${vars.email}`);
      router.push(`/verify-email?email=${encodeURIComponent(vars.email)}`);
    },
    onError: (err) => {
      setServerError(
        err instanceof ApiError ? err.message : 'Không thể kết nối tới máy chủ. Vui lòng thử lại.'
      );
    },
  });

  const onSubmit = (values: RegisterValues) => {
    setServerError(null);
    registerMutation.mutate(values);
  };

  return (
    <Card className="w-full max-w-md space-y-6 rounded-2xl p-6 sm:p-8 shadow-[var(--shadow-md)]">
      <div className="space-y-2 text-center">
        <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-base font-bold text-white shadow-xs">
          VT
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Tạo tài khoản mới</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Tham gia chia sẻ, thảo luận và kết nối mọi người
        </p>
      </div>
      {serverError && (
        <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger)]">
          {serverError}
        </div>
      )}
      <Form form={form} onSubmit={onSubmit} className="space-y-4">
        <FormInput name="name" label="Tên hiển thị" autoComplete="name" placeholder="Minh Nguyễn" />
        <FormInput name="email" label="Email" type="email" placeholder="ban@example.com" autoComplete="email" />
        <FormInput name="password" label="Mật khẩu" type="password" placeholder="Tối thiểu 8 ký tự" autoComplete="new-password" />
        <FormInput name="comfirmPassword" label="Nhập lại mật khẩu" type="password" placeholder="••••••••" autoComplete="new-password" />
        <FormSubmitButton variant="primary" size="lg" loading={registerMutation.isPending} className="w-full rounded-full">
          Đăng ký
        </FormSubmitButton>
      </Form>
      <p className="text-center text-sm text-[var(--text-secondary)]">
        Đã có tài khoản?{' '}
        <Link href="/login" className="font-semibold text-[var(--accent-primary)] hover:underline">
          Đăng nhập
        </Link>
      </p>
    </Card>
  );
}
