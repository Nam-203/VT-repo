'use client';

import * as React from 'react';
import Link from 'next/link';
import { Compass, Play, Sparkles } from 'lucide-react';
import { Button, Card, Skeleton } from '@/components/ui';
import { PostCard } from '@/components/social/PostCard';
import { useHomeFeed, type FeedFilter } from '@/hooks/useHomeFeed';
import type { PublicSystemSettings } from '@/types/contracts';
import { FeedComposer } from './home/FeedComposer';
import { cn } from '@/lib/cn';
import { toVideoStreamUrl } from '@/lib/media';

const FEED_FILTERS: { id: FeedFilter; label: string }[] = [
  { id: 'all', label: 'Dành cho bạn' },
  { id: 'following', label: 'Đang theo dõi' },
  { id: 'reels', label: 'Video Reels' },
  { id: 'communities', label: 'Cộng đồng' },
];

export function HomeFeedClient({ config }: { config: PublicSystemSettings }) {
  const f = useHomeFeed(config);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('compose') === '1') {
      const el = document.getElementById('home-composer-textarea');
      if (el instanceof HTMLTextAreaElement) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, []);

  return (
    <div className="space-y-5">
      <FeedComposer
        config={config}
        user={f.user}
        composerMode={f.composerMode}
        onModeChange={f.setComposerMode}
        draft={f.draft}
        onDraftChange={f.setDraft}
        contentWarning={f.contentWarning}
        onContentWarningChange={f.setContentWarning}
        cwOpen={f.cwOpen}
        onToggleCw={() => f.setCwOpen((v) => !v)}
        pollOptions={f.pollOptions}
        onPollOptionsChange={f.setPollOptions}
        selectedMedia={f.selectedMedia}
        uploadProgress={f.uploadProgress}
        maxLength={f.maxLength}
        maxImages={f.maxImages}
        remaining={f.remaining}
        fileInputRef={f.fileInputRef}
        videoInputRef={f.videoInputRef}
        onSelectImages={f.handleSelectImages}
        onSelectVideo={f.handleSelectVideo}
        onRemoveMedia={f.handleRemoveMedia}
        onSubmit={f.handleSubmit}
        submitting={f.createPostMutation.isPending}
        onOpenReels={f.openReels}
      />

      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {FEED_FILTERS.map((item) => {
          const active = f.filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => f.setFilter(item.id)}
              className={cn(
                'shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                active
                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--text-inverse)] shadow-[var(--shadow-xs)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {f.filter === 'reels' ? (
        <Card className="space-y-4 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Video Reels mới nhất</h2>
            <Link href="/reels">
              <Button variant="primary" size="sm" className="rounded-full">
                Mở trình xem Reels
              </Button>
            </Link>
          </div>
          {f.reelsPreviewLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="aspect-[9/16] w-full rounded-2xl" />
              ))}
            </div>
          ) : f.reelsPreviewError ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-sm font-semibold text-[var(--danger)]">Không tải được danh sách Reels</p>
              <Button variant="outline" size="sm" className="rounded-full" onClick={f.refetchReelsPreview}>
                Thử lại
              </Button>
            </div>
          ) : f.reelsPreview.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {f.reelsPreview.map((reel) => (
                <Link
                  key={reel.id}
                  href={`/reels?id=${encodeURIComponent(reel.id)}`}
                  className="group relative aspect-[9/16] overflow-hidden rounded-2xl bg-black"
                >
                  <video
                    src={toVideoStreamUrl(reel.videoUrl)}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2.5 text-white">
                    <p className="line-clamp-2 text-[11px] font-medium">
                      {reel.caption || `@${reel.authorUsername}`}
                    </p>
                    <p className="mt-0.5 text-[10px] text-white/75">
                      {reel.viewsCount} lượt xem · {reel.likesCount} thích
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
                <Play className="h-6 w-6" />
              </span>
              <p className="text-sm font-semibold">Chưa có video Reels nào</p>
              <Link href="/reels">
                <Button variant="outline" size="sm" className="rounded-full">
                  Đăng video Reels đầu tiên
                </Button>
              </Link>
            </div>
          )}
        </Card>
      ) : f.filter === 'following' && !f.isAuthenticated ? (
        <Card className="flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
          <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
            <Compass className="h-6 w-6" />
          </span>
          <h2 className="text-base font-bold">Đăng nhập để xem bảng tin Đang theo dõi</h2>
          <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
            Theo dõi bạn bè và tác giả yêu thích để cập nhật bài viết mới nhất của họ.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <Link href="/login"><Button variant="primary" size="md" className="rounded-full">Đăng nhập</Button></Link>
            <Link href="/explore"><Button variant="outline" size="md" className="rounded-full">Khám phá chủ đề</Button></Link>
          </div>
        </Card>
      ) : f.feedQuery.isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <Card key={i} className="space-y-3 rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="h-16 w-full rounded-xl" />
            </Card>
          ))}
        </div>
      ) : f.feedQuery.isError ? (
        <Card className="flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <h2 className="text-base font-bold text-[var(--danger)]">Không tải được bảng tin</h2>
          <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
            Máy chủ đang tạm thời gián đoạn. Vui lòng thử lại sau ít phút.
          </p>
          <Button variant="outline" size="sm" className="mt-4 rounded-full" onClick={() => void f.feedQuery.refetch()}>
            Thử lại
          </Button>
        </Card>
      ) : f.posts.length > 0 ? (
        <div className="space-y-4">
          {f.posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={f.currentUserId}
              onDeleted={f.invalidateFeed}
            />
          ))}
          {f.feedQuery.hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                size="sm"
                loading={f.feedQuery.isFetchingNextPage}
                onClick={() => f.feedQuery.fetchNextPage()}
                className="rounded-full"
              >
                Tải thêm bài viết
              </Button>
            </div>
          )}
        </div>
      ) : (
        <Card className="flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
          <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
            {f.filter === 'following' ? <Compass className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
          </span>
          <h2 className="text-base font-bold">
            {f.filter === 'following'
              ? 'Bạn chưa theo dõi ai'
              : f.filter === 'communities'
                ? 'Chưa có bài viết cộng đồng'
                : 'Bảng tin chưa có bài viết mới'}
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
            {f.isAuthenticated
              ? f.filter === 'following'
                ? 'Hãy theo dõi thêm tài khoản bạn yêu thích để bài viết mới xuất hiện tại đây.'
                : f.filter === 'communities'
                  ? 'Tham gia hoặc tạo cộng đồng để bắt đầu thảo luận theo chủ đề bạn quan tâm.'
                  : 'Hãy chia sẻ bài viết đầu tiên của bạn hoặc khám phá các chủ đề đang nổi trên Vòng Tròn.'
              : 'Đăng nhập hoặc tạo tài khoản để bắt đầu chia sẻ bài viết đầu tiên, thả cảm xúc và trò chuyện cùng mọi người trên Vòng Tròn.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {f.isAuthenticated ? (
              f.filter === 'communities' ? (
                <Link href="/communities">
                  <Button variant="primary" size="md" className="rounded-full">Khám phá cộng đồng</Button>
                </Link>
              ) : (
                <Button
                  variant="primary"
                  size="md"
                  className="rounded-full"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                >
                  Viết bài ngay
                </Button>
              )
            ) : (
              <Link href="/register">
                <Button variant="primary" size="md" className="rounded-full">Tạo tài khoản</Button>
              </Link>
            )}
            <Link href="/explore">
              <Button variant="outline" size="md" className="rounded-full">Khám phá chủ đề</Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
