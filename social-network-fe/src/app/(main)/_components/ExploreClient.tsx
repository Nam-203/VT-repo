'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Flame, Hash, Search, Users } from 'lucide-react';
import { Avatar, Badge, Button, Card, Skeleton } from '@/components/ui';
import { PostCard } from '@/components/social/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { socialService } from '@/services/social.service';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/lib/cn';

type SearchTab = 'all' | 'users' | 'posts' | 'communities' | 'hashtags';

const TABS: Array<{ id: SearchTab; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'users', label: 'Người dùng' },
  { id: 'posts', label: 'Bài viết' },
  { id: 'communities', label: 'Cộng đồng' },
  { id: 'hashtags', label: 'Hashtag' },
];

export function ExploreClient() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  return <ExploreContent key={initialQ} initialQ={initialQ} />;
}

function ExploreContent({ initialQ }: { initialQ: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? user?.userId ?? null;

  const [query, setQuery] = React.useState(initialQ);
  const [debouncedQuery, setDebouncedQuery] = React.useState(initialQ.trim());
  const [tab, setTab] = React.useState<SearchTab>('all');

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const isSearching = Boolean(debouncedQuery);

  const searchQuery = useQuery({
    queryKey: ['search', debouncedQuery, tab],
    enabled: isSearching,
    queryFn: () =>
      socialService
        .search(debouncedQuery, tab)
        .then((res) => res.data ?? { users: [], posts: [], hashtags: [], communities: [] }),
  });

  const exploreQuery = useQuery({
    queryKey: ['explore'],
    enabled: !isSearching,
    queryFn: () =>
      socialService
        .getExplore(15)
        .then((data) => data ?? { trendingHashtags: [], posts: [], suggestedUsers: [] }),
  });

  const handleFollowToggle = async (userId: string, isFollowing?: boolean) => {
    if (!isAuthenticated) {
      toast.info('Vui lòng đăng nhập để theo dõi');
      return;
    }
    try {
      if (isFollowing) {
        await socialService.unfollowUser(userId);
        toast.success('Đã hủy theo dõi');
      } else {
        await socialService.userAction(userId, 'follow');
        toast.success('Đã theo dõi tài khoản');
      }
      qc.invalidateQueries({ queryKey: ['search'] });
      qc.invalidateQueries({ queryKey: ['explore'] });
    } catch (err) {
      toast.error('Chưa thể cập nhật', err instanceof ApiError ? err.message : 'Vui lòng thử lại.');
    }
  };

  const loading = isSearching ? searchQuery.isLoading : exploreQuery.isLoading;
  const isError = isSearching ? searchQuery.isError : exploreQuery.isError;
  const users = isSearching ? searchQuery.data?.users ?? [] : exploreQuery.data?.suggestedUsers ?? [];
  const hashtags = isSearching
    ? searchQuery.data?.hashtags ?? []
    : exploreQuery.data?.trendingHashtags ?? [];
  const communities = isSearching ? searchQuery.data?.communities ?? [] : [];
  const posts = isSearching ? searchQuery.data?.posts ?? [] : exploreQuery.data?.posts ?? [];
  const hasAny =
    users.length > 0 || hashtags.length > 0 || communities.length > 0 || posts.length > 0;

  return (
    <div className="space-y-5">
      <Card className="space-y-3 rounded-2xl p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            id="explore-search-input"
            name="q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm người dùng, bài viết, #hashtag, cộng đồng (có/không dấu)..."
            className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </div>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                tab === item.id
                  ? 'bg-[var(--text-primary)] text-[var(--text-inverse)]'
                  : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="space-y-2 rounded-2xl p-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-full" />
            </Card>
          ))}
        </div>
      ) : isError ? (
        <Card className="flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <h2 className="text-base font-bold text-[var(--danger)]">
            {isSearching ? 'Không thể tìm kiếm lúc này' : 'Không tải được mục Khám phá'}
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
            Máy chủ đang tạm thời gián đoạn. Vui lòng thử lại sau.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4 rounded-full"
            onClick={() => void (isSearching ? searchQuery.refetch() : exploreQuery.refetch())}
          >
            Thử lại
          </Button>
        </Card>
      ) : !hasAny ? (
        <Card className="flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
          <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--warning-soft)] text-[var(--warning)]">
            <Flame className="h-6 w-6" />
          </span>
          <h2 className="text-base font-bold">
            {isSearching
              ? `Không tìm thấy kết quả cho "${debouncedQuery}"`
              : 'Chưa có chủ đề xu hướng mới'}
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
            Thử tìm theo tên hiển thị không dấu (ví dụ: Minh Nguyen, Lan Anh), #hashtag hoặc cộng đồng.
          </p>
        </Card>
      ) : (
        <div className="space-y-5">
          {users.length > 0 && (tab === 'all' || tab === 'users' || !isSearching) && (
            <Card className="space-y-3 rounded-2xl p-4">
              <h2 className="text-sm font-bold">
                {isSearching ? 'Người dùng' : 'Gợi ý theo dõi'}
              </h2>
              <div className="divide-y divide-[var(--border-subtle)]">
                {users.map((u) => (
                  <div
                    key={u.userId}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <Link
                      href={`/u/${encodeURIComponent(u.username)}`}
                      className="flex min-w-0 flex-1 items-center gap-3"
                    >
                      <Avatar src={u.avatarUrl} name={u.displayName} size="md" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold hover:underline">
                          {u.displayName}
                        </p>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          @{u.username}
                        </p>
                        {u.bio && (
                          <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                            {u.bio}
                          </p>
                        )}
                      </div>
                    </Link>
                    {currentUserId !== u.userId && (
                      <Button
                        size="sm"
                        variant={u.isFollowing ? 'secondary' : 'outline'}
                        className="shrink-0 rounded-full"
                        onClick={() => handleFollowToggle(u.userId, u.isFollowing)}
                      >
                        {u.isFollowing ? 'Đang theo dõi' : 'Theo dõi'}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {hashtags.length > 0 && (tab === 'all' || tab === 'hashtags' || !isSearching) && (
            <Card className="space-y-3 rounded-2xl p-4">
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4 text-[var(--accent-primary)]" />
                <h2 className="text-sm font-bold">
                  {isSearching ? 'Hashtag phù hợp' : 'Xu hướng nổi bật'}
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {hashtags.map((h) => (
                  <button
                    key={h.tag}
                    type="button"
                    onClick={() => setQuery(`#${h.tag}`)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 px-3.5 py-1.5 text-xs font-semibold hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
                  >
                    <span>#{h.tag}</span>
                    <span className="text-[11px] font-normal text-[var(--text-muted)]">
                      {h.postsCount} bài
                    </span>
                  </button>
                ))}
              </div>
            </Card>
          )}

          {communities.length > 0 && (tab === 'all' || tab === 'communities') && (
            <Card className="space-y-3 rounded-2xl p-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--accent-secondary)]" />
                <h2 className="text-sm font-bold">Cộng đồng</h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {communities.map((c) => (
                  <Link
                    key={c.id}
                    href={`/communities/${encodeURIComponent(c.slug)}`}
                    className="rounded-xl border border-[var(--border-subtle)] p-3 transition-colors hover:border-[var(--accent-primary)]/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold">{c.name}</p>
                      <Badge variant="info">{c.membersCount ?? 0} tv</Badge>
                    </div>
                    {c.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                        {c.description}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            </Card>
          )}

          {posts.length > 0 && (tab === 'all' || tab === 'posts' || !isSearching) && (
            <div className="space-y-4">
              <h2 className="px-1 text-sm font-bold">
                {isSearching ? 'Bài viết phù hợp' : 'Bài viết đang được quan tâm'}
              </h2>
              {posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUserId={currentUserId}
                  onDeleted={() => {
                    qc.invalidateQueries({ queryKey: ['search'] });
                    qc.invalidateQueries({ queryKey: ['explore'] });
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
