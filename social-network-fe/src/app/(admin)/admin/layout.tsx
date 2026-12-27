import Link from 'next/link';
import { Badge, ThemeToggle } from '@/components/ui';
import { AdminAuthGate } from '@/components/admin/AdminAuthGate';
import {
  Activity,
  FileText,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';

const navItems = [
  { href: '/admin', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/admin/users', label: 'Tài khoản', icon: Users },
  { href: '/admin/roles', label: 'Phân quyền', icon: ShieldCheck },
  { href: '/admin/reports', label: 'Báo cáo', icon: ShieldAlert },
  { href: '/admin/settings', label: 'Cấu hình', icon: Settings },
  { href: '/admin/audit-logs', label: 'Nhật ký', icon: FileText },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminAuthGate>
      <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <aside className="hidden w-60 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] md:flex md:flex-col">
          <div className="flex h-16 items-center gap-2.5 border-b border-[var(--border-subtle)] px-5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-xs font-bold text-white shadow-xs">
              AD
            </span>
            <span className="text-sm font-bold tracking-tight">Quản trị Vòng Tròn</span>
          </div>
          <nav className="flex-1 space-y-1 p-3">
            {navItems.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
          <div className="border-t border-[var(--border-subtle)] p-4">
            <Link href="/" className="text-xs font-medium text-[var(--accent-primary)] hover:underline">
              ← Quay về mạng xã hội
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-6">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--accent-primary)]" />
              <span className="text-sm font-semibold">Quản trị nội bộ</span>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Link
                href="/"
                className="inline-flex items-center rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:hidden"
              >
                ← Trang chủ
              </Link>
              <Badge variant="warning" className="hidden sm:inline-flex">Quản trị</Badge>
            </div>
          </header>
          <nav className="no-scrollbar flex gap-1 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 md:hidden">
            {navItems.map(({ href, label }) => (
              <Link key={href} href={href} className="shrink-0 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]">
                {label}
              </Link>
            ))}
          </nav>
          <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>
    </AdminAuthGate>
  );
}
