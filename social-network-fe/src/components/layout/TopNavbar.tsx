'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  Bell,
  Compass,
  Feather,
  Home,
  MessageSquare,
  Search,
  Users,
  Video,
} from 'lucide-react';
import { Button, ThemeToggle } from '@/components/ui';
import { UserMenu } from '@/components/layout/UserMenu';
import type { AuthUserProfile } from '@/store/slices/auth.slice';
import { cn } from '@/lib/cn';

const TOP_DOCK_ITEMS = [
  { href: '/', label: 'Bảng tin', icon: Home },
  { href: '/reels', label: 'Reels', icon: Video },
  { href: '/explore', label: 'Khám phá', icon: Compass },
  { href: '/communities', label: 'Cộng đồng', icon: Users },
  { href: '/messages', label: 'Tin nhắn', icon: MessageSquare },
] as const;

interface TopNavbarProps {
  pathname: string;
  user: AuthUserProfile | null;
  isAuthenticated: boolean;
  unreadNotificationsCount: number;
  unreadMessagesCount: number;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  onLogout: () => void;
}

export function TopNavbar({
  pathname,
  user,
  isAuthenticated,
  unreadNotificationsCount,
  unreadMessagesCount,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onLogout,
}: TopNavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)]/80 bg-[var(--bg-surface)]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1520px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex shrink-0 items-center gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-xs font-bold text-white shadow-xs">
              VT
            </span>
            <span className="text-base font-bold tracking-tight">Vòng Tròn</span>
          </Link>

          <Link
            href="/explore"
            aria-label="Tìm kiếm"
            title="Tìm kiếm"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/80 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:inline-flex 2xl:hidden"
          >
            <Search className="h-4 w-4" />
          </Link>

          <form onSubmit={onSearchSubmit} className="relative hidden 2xl:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm kiếm..."
              className="h-9 w-52 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/80 pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
            />
          </form>
        </div>

        <nav
          aria-label="Điều hướng chính"
          className="hidden shrink-0 items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/75 p-1 md:flex"
        >
          {TOP_DOCK_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                title={label}
                className={cn(
                  'relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap',
                  active
                    ? 'text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="top-dock-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 -z-0 rounded-full bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]"
                  />
                )}
                <Icon className={cn('relative z-10 h-4 w-4 shrink-0', active && 'text-[var(--accent-primary)]')} />
                <span className="relative z-10 hidden lg:inline">{label}</span>
                {href === '/messages' && unreadMessagesCount > 0 && (
                  <span className="relative z-10 ml-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[10px] font-bold text-white">
                    {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/notifications"
            aria-label="Thông báo"
            title="Thông báo"
            className="relative hidden h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] md:inline-flex"
          >
            <Bell className="h-4 w-4" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute right-0.5 top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[9px] font-bold leading-4 text-white">
                {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
              </span>
            )}
          </Link>
          <ThemeToggle />
          <Link href="/?compose=1" className="hidden xl:inline-flex">
            <Button variant="secondary" size="sm" className="rounded-full gap-1.5 whitespace-nowrap">
              <Feather className="h-3.5 w-3.5" />
              <span>Đăng bài</span>
            </Button>
          </Link>
          <Link
            href="/?compose=1"
            aria-label="Đăng bài"
            title="Đăng bài"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)] sm:inline-flex xl:hidden"
          >
            <Feather className="h-4 w-4" />
          </Link>
          {isAuthenticated && user ? (
            <UserMenu user={user} onLogout={onLogout} />
          ) : (
            <Link href="/login" className="shrink-0">
              <Button variant="primary" size="sm" className="rounded-full whitespace-nowrap">
                Đăng nhập
              </Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
