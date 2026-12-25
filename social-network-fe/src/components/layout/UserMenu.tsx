'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  ChevronDown,
  Lock,
  LogOut,
  Settings,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Avatar } from '@/components/ui';
import type { AuthUserProfile } from '@/hooks/useAuth';
import { cn } from '@/lib/cn';

interface UserMenuProps {
  user: AuthUserProfile;
  onLogout: () => void;
}

export function UserMenu({ user, onLogout }: UserMenuProps) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const displayName = user.displayName ?? user.name ?? 'Thành viên';
  const handle = user.username ? `@${user.username}` : user.email ?? '';
  const isAdmin = Boolean(user.roles?.some((r) => r.isAdmin));

  React.useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const menuItems = [
    { href: '/profile', label: 'Trang cá nhân', icon: User },
    { href: '/bookmarks', label: 'Đã lưu', icon: Bookmark },
    { href: '/settings?tab=profile', label: 'Cài đặt hồ sơ', icon: Settings },
    { href: '/settings?tab=privacy', label: 'Quyền riêng tư', icon: Lock },
    { href: '/settings?tab=security', label: 'Bảo mật & Phiên', icon: ShieldCheck },
  ];

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Mở menu tài khoản"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex items-center gap-1 rounded-full p-0.5 pr-1.5 transition-colors hover:bg-[var(--bg-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] cursor-pointer',
          open && 'bg-[var(--bg-surface-muted)]'
        )}
      >
        <Avatar src={user.avatarUrl} name={displayName} size="sm" />
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 text-[var(--text-muted)] transition-transform duration-200',
            open && 'rotate-180 text-[var(--text-primary)]'
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}
            className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] shadow-[var(--shadow-lg)]"
          >
            {/* User Header */}
            <Link
              href="/profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 border-b border-[var(--border-subtle)] p-3.5 transition-colors hover:bg-[var(--bg-surface-muted)]/60"
            >
              <Avatar src={user.avatarUrl} name={displayName} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                  {displayName}
                </p>
                {handle && (
                  <p className="truncate text-xs text-[var(--text-muted)]">{handle}</p>
                )}
              </div>
            </Link>

            {/* Primary Options */}
            <div className="p-1.5">
              {menuItems.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
                >
                  <Icon className="h-4 w-4 text-[var(--text-secondary)]" />
                  <span>{label}</span>
                </Link>
              ))}

              {/* Admin-only entry (strictly hidden from regular users) */}
              {isAdmin && (
                <Link
                  href="/admin"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--warning)] transition-colors hover:bg-[var(--warning-soft)]"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>Quản trị hệ thống</span>
                </Link>
              )}
            </div>

            {/* Logout */}
            <div className="border-t border-[var(--border-subtle)] p-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
