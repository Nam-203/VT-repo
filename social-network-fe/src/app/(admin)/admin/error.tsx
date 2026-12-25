'use client';

import { RouteErrorView } from '@/components/feedback/RouteErrorView';

export default function AdminError({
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
      title="Lỗi tải khu vực Quản trị"
      description="Không thể truy xuất dữ liệu quản trị. Kiểm tra quyền truy cập và thử lại."
    />
  );
}
