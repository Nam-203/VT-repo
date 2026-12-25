'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Lock } from 'lucide-react';
import { Button, Card, EmptyState, Skeleton, Tabs } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { socialService } from '@/services/social.service';
import { DraftsTab } from './studio/DraftsTab';
import { CustomFeedsTab } from './studio/CustomFeedsTab';

type StudioTab = 'analytics' | 'drafts' | 'feeds';

export function CreatorStudioClient() {
  const { isAuthenticated } = useAuth();
  const [tab, setTab] = React.useState<StudioTab>('analytics');

  const analyticsQuery = useQuery({
    queryKey: ['creator', 'analytics'],
    enabled: isAuthenticated && tab === 'analytics',
    queryFn: () => socialService.getCreatorAnalytics(),
  });

  if (!isAuthenticated) {
    return (
      <Card className="rounded-2xl p-8">
        <EmptyState
          icon={<Lock className="h-10 w-10 text-[var(--accent-primary)]" />}
          title="Creator Studio"
          description="Đăng nhập để xem thống kê tương tác, quản lý bài nháp/lên lịch và tạo bảng tin tùy chỉnh."
          action={
            <Link href="/login">
              <Button className="rounded-full">Đăng nhập</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const stats = analyticsQuery.data;

  return (
    <div className="space-y-5">
      <Card className="space-y-4 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[var(--accent-primary)]" />
          <h1 className="text-xl font-bold tracking-tight">Creator Studio</h1>
        </div>
        <Tabs
          layoutId="studio-tabs"
          value={tab}
          onChange={(v) => setTab(v as StudioTab)}
          options={[
            { id: 'analytics', label: 'Thống kê' },
            { id: 'drafts', label: 'Nháp & Lên lịch' },
            { id: 'feeds', label: 'Bảng tin tùy chỉnh' },
          ]}
        />
      </Card>

      {tab === 'analytics' && (
        <div className="space-y-4">
          {analyticsQuery.isLoading || !stats ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { label: 'Bài viết', value: stats.totalPosts },
                  { label: 'Lượt thích', value: stats.totalLikes },
                  { label: 'Bình luận', value: stats.totalReplies },
                  { label: 'Đăng lại', value: stats.totalReposts },
                  { label: 'Video Reels', value: stats.totalReels },
                  { label: 'Lượt xem Reels', value: stats.totalReelViews },
                ].map((item) => (
                  <Card key={item.label} className="rounded-2xl p-4">
                    <p className="text-xs text-[var(--text-muted)]">{item.label}</p>
                    <p className="mt-1 text-2xl font-bold tabular-nums">{item.value}</p>
                  </Card>
                ))}
              </div>

              <Card className="space-y-3 rounded-2xl p-5">
                <h2 className="text-sm font-bold">Bài viết nổi bật nhất</h2>
                {stats.topPosts.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">Bạn chưa đăng bài viết nào.</p>
                ) : (
                  <div className="space-y-2">
                    {stats.topPosts.map((p) => (
                      <Link
                        key={p.id}
                        href={`/post/${p.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm hover:border-[var(--accent-primary)]"
                      >
                        <span className="line-clamp-1 max-w-md">{p.content || '[Media]'}</span>
                        <span className="text-xs tabular-nums text-[var(--text-muted)]">
                          {p.likesCount} thích · {p.repliesCount} trả lời · {p.repostsCount} repost
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {tab === 'drafts' && <DraftsTab />}
      {tab === 'feeds' && <CustomFeedsTab />}
    </div>
  );
}
