'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Bookmark, Flame, Play, Settings, User } from 'lucide-react';
import { Avatar, Button } from '@/components/ui';
import { socialService } from '@/services/social.service';
import type { AuthUserProfile } from '@/store/slices/auth.slice';

interface LeftBentoRailProps {
  user: AuthUserProfile | null;
  isAuthenticated: boolean;
  displayName: string;
  handle: string;
}

export function LeftBentoRail({
  user,
  isAuthenticated,
  displayName,
  handle,
}: LeftBentoRailProps) {
  const trendingQuery = useQuery({
    queryKey: ['trending-rail'],
    staleTime: 60_000,
    queryFn: () => socialService.getTrending(5).catch(() => null),
  });
  const trendingTags = trendingQuery.data?.hashtags ?? [];

  return (
    <aside className="hidden space-y-4 lg:block">
      <div className="sticky top-22 space-y-4">
        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]">
          <div className="h-14 bg-gradient-to-r from-[#2563EB]/20 via-[#0D9488]/20 to-[#2563EB]/10" />
          <div className="-mt-6 px-5 pb-5">
            <Avatar
              src={user?.avatarUrl}
              name={isAuthenticated ? displayName : 'Khách'}
              size="lg"
              className="ring-4 ring-[var(--bg-surface)]"
            />
            {isAuthenticated ? (
              <>
                <h2 className="mt-3 truncate text-base font-bold leading-snug">{displayName}</h2>
                {handle && <p className="truncate text-xs text-[var(--text-muted)]">{handle}</p>}
                <div className="mt-3 flex gap-4 text-xs">
                  <span>
                    <strong className="text-[var(--text-primary)]">{user?.followersCount ?? 0}</strong>{' '}
                    <span className="text-[var(--text-muted)]">người theo dõi</span>
                  </span>
                  <span>
                    <strong className="text-[var(--text-primary)]">{user?.followingCount ?? 0}</strong>{' '}
                    <span className="text-[var(--text-muted)]">đang theo dõi</span>
                  </span>
                </div>
              </>
            ) : (
              <>
                <h2 className="mt-3 text-base font-bold leading-snug">Chào mừng đến Vòng Tròn</h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Không gian chia sẻ câu chuyện, video ngắn Reels và kết nối bạn bè Việt Nam.
                </p>
                <div className="mt-4 flex gap-2">
                  <Link href="/register" className="flex-1">
                    <Button variant="primary" size="sm" className="w-full rounded-xl">
                      Tạo tài khoản
                    </Button>
                  </Link>
                  <Link href="/login" className="flex-1">
                    <Button variant="outline" size="sm" className="w-full rounded-xl">
                      Đăng nhập
                    </Button>
                  </Link>
                </div>
              </>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs font-medium text-[var(--text-secondary)]">
              <Link href="/profile" className="inline-flex items-center gap-1 hover:text-[var(--accent-primary)]">
                <User className="h-3.5 w-3.5" /> Hồ sơ
              </Link>
              <Link href="/bookmarks" className="inline-flex items-center gap-1 hover:text-[var(--accent-primary)]">
                <Bookmark className="h-3.5 w-3.5" /> Đã lưu
              </Link>
              <Link href="/studio" className="inline-flex items-center gap-1 hover:text-[var(--accent-primary)]">
                <BarChart3 className="h-3.5 w-3.5" /> Studio
              </Link>
              <Link href="/settings" className="inline-flex items-center gap-1 hover:text-[var(--accent-primary)]">
                <Settings className="h-3.5 w-3.5" /> Cài đặt
              </Link>
            </div>
          </div>
        </div>

        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--warning-soft)] text-[var(--warning)]">
              <Flame className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-bold">Nhịp sống Việt Nam</h3>
          </div>
          {trendingTags.length > 0 ? (
            <div className="space-y-1.5">
              {trendingTags.map((item) => (
                <Link
                  key={item.tag}
                  href={`/explore?q=${encodeURIComponent(`#${item.tag}`)}`}
                  className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs transition-colors hover:bg-[var(--bg-surface-muted)]"
                >
                  <span className="font-semibold text-[var(--text-primary)]">#{item.tag}</span>
                  <span className="text-[11px] text-[var(--text-muted)]">{item.postsCount} bài</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Chủ đề nổi bật theo khu vực sẽ hiển thị ngay khi cộng đồng bắt đầu thảo luận.
            </p>
          )}
          <Link href="/explore" className="inline-block text-xs font-semibold text-[var(--accent-primary)] hover:underline">
            Khám phá chủ đề →
          </Link>
        </div>

        <Link
          href="/reels"
          className="group block overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-gradient-to-br from-[#0f172a] via-[#172554] to-[#0f766e] p-4 text-white shadow-[var(--shadow-xs)] transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-medium text-white/75">Video ngắn 9:16</span>
              <h3 className="text-sm font-bold">Khám phá Reels</h3>
            </div>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 backdrop-blur transition-transform group-hover:scale-105">
              <Play className="h-4 w-4 fill-white" />
            </span>
          </div>
        </Link>

        <p className="px-2 text-[11px] text-[var(--text-muted)]">
          © 2026 Vòng Tròn · Điều khoản · Quyền riêng tư
        </p>
      </div>
    </aside>
  );
}
