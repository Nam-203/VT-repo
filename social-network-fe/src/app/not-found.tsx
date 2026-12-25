import Link from 'next/link';
import { Compass, Home } from 'lucide-react';
import { Button, Card } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-12 text-[var(--text-primary)]">
      <Card className="w-full max-w-md space-y-5 rounded-2xl p-8 text-center shadow-[var(--shadow-sm)]">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
          <Compass className="h-7 w-7" />
        </span>
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--accent-primary)]">
            404
          </p>
          <h1 className="text-xl font-bold tracking-tight">Không tìm thấy trang</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Liên kết có thể đã thay đổi, bị xóa hoặc không còn tồn tại.
          </p>
        </div>
        <div className="flex justify-center gap-2.5">
          <Link href="/">
            <Button variant="primary" size="sm" className="rounded-full">
              <Home className="h-3.5 w-3.5" /> Về bảng tin
            </Button>
          </Link>
          <Link href="/explore">
            <Button variant="outline" size="sm" className="rounded-full">
              Khám phá
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
