'use client';

import { RouteErrorView } from '@/components/feedback/RouteErrorView';

export default function AuthError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorView
      error={error}
      reset={reset}
      title="Không thể tải trang xác thực"
    />
  );
}
