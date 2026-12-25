'use client';

import * as React from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error('[GlobalError]', error);
  }, [error]);

  return (
    <html lang="vi">
      <body className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-bold">Hệ thống gặp sự cố tạm thời</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Vui lòng tải lại trang hoặc thử lại sau giây lát.
          </p>
          {error.digest && (
            <p className="font-mono text-xs text-slate-400">Mã lỗi: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center justify-center rounded-full bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      </body>
    </html>
  );
}
