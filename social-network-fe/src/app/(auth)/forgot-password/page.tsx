import * as React from 'react';
import type { Metadata } from 'next';
import { Card } from '@/components/ui';
import { ForgotPasswordForm } from '../_components/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'Quên mật khẩu',
};

export default function ForgotPasswordPage() {
  return (
    <React.Suspense fallback={<Card className="h-80 w-full max-w-md animate-pulse rounded-2xl" />}>
      <ForgotPasswordForm />
    </React.Suspense>
  );
}
