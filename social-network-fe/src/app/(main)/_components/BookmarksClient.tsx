'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { Bookmark, Play } from 'lucide-react';
import { Button, Card, EmptyState, Skeleton, Tabs } from '@/components/ui';
import { PostCard } from '@/components/social/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { useBookmarksQuery } from '@/hooks/queries/useSocialQueries';
import type { PostDetail } from '@/services/social.service';
import { toVideoStreamUrl } from '@/lib/media';

type BookmarkFilter = 'all' | 'posts' | 'reels';

export function BookmarksClient() {
  const qc = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const currentUserId = user?.id ?? user?.userId ?? null;
  const [filter, setFilter] = React.useState<BookmarkFilter>('all');
  const { data: items = [], isLoading } = useBookmarksQuery(filter, isAuthenticated);

  return (
    <div className="space-y-5">
      <Card className="space-y-4 rounded-2xl p-4 sm:p-5">
        <h1 className="text-xl font-bold tracking-tight">Đã lưu</h1>
        <Tabs
          layoutId="bookmark-tabs"
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: 'Tất cả' },
            { id: 'posts', label: 'Bài viết' },
            { id: 'reels', label: 'Reels' },
          ]}
        />
      </Card>
      {authLoading || isLoading ? (
        <Card className="space-y-3 rounded-2xl"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-4 w-full" /></Card>
      ) : !isAuthenticated ? (
        <Card className="rounded-2xl p-6">
          <EmptyState icon={<Bookmark className="h-10 w-10 text-[var(--accent-primary)]" />} title="Đăng nhập để xem mục đã lưu" description="Lưu lại bài viết hay và video Reels yêu thích để xem lại bất cứ lúc nào." action={<Link href="/login"><Button className="rounded-full">Đăng nhập</Button></Link>} />
        </Card>
      ) : items.length === 0 ? (
        <Card className="rounded-2xl p-6">
          <EmptyState icon={<Bookmark className="h-10 w-10 text-[var(--text-muted)]" />} title="Bạn chưa lưu nội dung nào" description="Nhấn biểu tượng lưu trên bất kỳ bài viết hoặc Reels nào để ghim vào đây." />
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((item) =>
            item.bookmarkKind === 'REEL' && item.videoUrl ? (
              <Link
                key={`reel-${item.id}`}
                href={`/reels?id=${encodeURIComponent(item.id)}`}
                className="flex items-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 transition-colors hover:border-[var(--accent-primary)]"
              >
                <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-black">
                  <video src={toVideoStreamUrl(item.videoUrl)} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/25 text-white">
                    <Play className="h-5 w-5 fill-white" />
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <span className="text-[11px] font-semibold uppercase text-[var(--accent-secondary)]">Video Reels</span>
                  <p className="truncate text-sm font-bold">{item.authorName ?? 'Thành viên'}</p>
                  <p className="line-clamp-2 text-xs text-[var(--text-secondary)]">{item.caption ?? item.content ?? ''}</p>
                </div>
              </Link>
            ) : (
              <PostCard
                key={`post-${item.id}`}
                post={{
                  ...(item as PostDetail),
                  authorName: item.authorName ?? 'Thành viên',
                  authorUsername: item.authorUsername ?? 'user',
                  content: item.content ?? '',
                  isBookmarked: true,
                }}
                currentUserId={currentUserId}
                onDeleted={() => qc.invalidateQueries({ queryKey: ['bookmarks'] })}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}
