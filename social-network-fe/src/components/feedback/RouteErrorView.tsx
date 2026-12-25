'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { Button, Card } from '@/components/ui';

export interface RouteErrorViewProps {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  description?: string;
}

export function RouteErrorView({
  error,
  reset,
  title = 'Đã có lỗi xảy ra',
  description = 'Không thể tải nội dung lúc này. Vui lòng thử lại hoặc quay về trang chủ.',
}: RouteErrorViewProps) {
  React.useEffect(() => {
    // Hook point for Sentry / observability reporting in production
    console.error('[RouteErrorBoundary]', error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4">
      <Card className="w-full max-w-md space-y-5 rounded-2xl p-6 text-center shadow-[var(--shadow-sm)] sm:p-8">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
          <AlertTriangle className="h-6 w-6" />
        </span>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          <p className="text-sm text-[var(--text-secondary)]">{description}</p>
          {error.digest && (
            <p className="pt-1 font-mono text-[11px] text-[var(--text-muted)]">
              Mã lỗi: {error.digest}
            </p>
          )}
        </div>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Button variant="primary" size="sm" onClick={reset} className="rounded-full">
            <RotateCcw className="h-3.5 w-3.5" /> Thử lại
          </Button>
          <Link href="/">
            <Button variant="outline" size="sm" className="rounded-full">
              <Home className="h-3.5 w-3.5" /> Về trang chủ
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
