'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, Compass, Home, MessageSquare, Video } from 'lucide-react';
import { useAuth, useLogout } from '@/hooks/useAuth';
import { useAppSelector } from '@/store/hooks';
import { useToast } from '@/hooks/useToast';
import { TopNavbar } from './TopNavbar';
import { LeftBentoRail } from './LeftBentoRail';
import { cn } from '@/lib/cn';

const MOBILE_DOCK_ITEMS = [
  { href: '/', label: 'Bảng tin', icon: Home },
  { href: '/reels', label: 'Reels', icon: Video },
  { href: '/explore', label: 'Khám phá', icon: Compass },
  { href: '/notifications', label: 'Thông báo', icon: Bell },
  { href: '/messages', label: 'Tin nhắn', icon: MessageSquare },
] as const;

interface SocialShellProps {
  children: React.ReactNode;
  hideRightSidebar?: boolean;
  wideCenter?: boolean;
}

export function SocialShell({
  children,
  hideRightSidebar,
  wideCenter,
}: SocialShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isFocusedRoute =
    pathname.startsWith('/messages') || pathname.startsWith('/reels');
  const effectiveHideRight = hideRightSidebar ?? isFocusedRoute;
  const effectiveWideCenter = wideCenter ?? isFocusedRoute;

  const { user, isAuthenticated } = useAuth();
  const { unreadNotificationsCount, unreadMessagesCount } = useAppSelector(
    (s) => s.realtime
  );
  const logout = useLogout();
  const toast = useToast();
  const [searchQuery, setSearchQuery] = React.useState('');

  const displayName = user?.displayName ?? user?.name ?? 'Thành viên';
  const handle = user?.username ? `@${user.username}` : user?.email ?? '';

  const handleLogout = async () => {
    await logout.mutateAsync().catch(() => undefined);
    toast.info('Đã đăng xuất');
    router.push('/');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore');
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopNavbar
        pathname={pathname}
        user={user}
        isAuthenticated={isAuthenticated}
        unreadNotificationsCount={unreadNotificationsCount}
        unreadMessagesCount={unreadMessagesCount}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={handleSearch}
        onLogout={handleLogout}
      />

      {effectiveHideRight ? (
        <main
          className={cn(
            'mx-auto w-full px-4 pb-24 pt-4 sm:px-6 md:pb-8 lg:px-8',
            effectiveWideCenter ? 'max-w-[1360px]' : 'max-w-[1040px]'
          )}
        >
          {children}
        </main>
      ) : (
        <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 pb-24 pt-6 sm:px-6 md:pb-10 lg:grid-cols-[300px_minmax(0,1fr)] lg:px-8 xl:grid-cols-[340px_minmax(0,1fr)] xl:gap-8">
          <LeftBentoRail
            user={user}
            isAuthenticated={isAuthenticated}
            displayName={displayName}
            handle={handle}
          />
          <main className="min-w-0 w-full space-y-5">{children}</main>
        </div>
      )}

      <nav
        aria-label="Điều hướng di động"
        className="fixed bottom-3 left-3 right-3 z-30 mx-auto flex h-14 max-w-md items-center justify-around rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 px-1 shadow-[var(--shadow-md)] backdrop-blur-xl md:hidden"
      >
        {MOBILE_DOCK_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              className={cn(
                'flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition-colors',
                active
                  ? 'text-[var(--accent-primary)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              )}
            >
              <span className="relative">
                <Icon className={cn('h-5 w-5', active && 'stroke-[2.25]')} />
                {href === '/notifications' && unreadNotificationsCount > 0 && (
                  <span className="absolute -right-2 -top-1 inline-flex min-w-3.5 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[9px] font-bold leading-3.5 text-white">
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </span>
                )}
                {href === '/messages' && unreadMessagesCount > 0 && (
                  <span className="absolute -right-2 -top-1 inline-flex min-w-3.5 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[9px] font-bold leading-3.5 text-white">
                    {unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}
                  </span>
                )}
              </span>
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
