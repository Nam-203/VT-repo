import * as React from 'react';
import type { Metadata } from 'next';
import { Card } from '@/components/ui';
import { VerifyEmailForm } from '../_components/VerifyEmailForm';

export const metadata: Metadata = {
  title: 'Xác minh email',
};

export default function VerifyEmailPage() {
  return (
    <React.Suspense fallback={<Card className="h-80 w-full max-w-md animate-pulse rounded-2xl" />}>
      <VerifyEmailForm />
    </React.Suspense>
  );
}
