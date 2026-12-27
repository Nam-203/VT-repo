'use client';

import * as React from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, Loader2, Play, Upload } from 'lucide-react';
import { Button, Modal, Skeleton } from '@/components/ui';
import { useReels } from '@/hooks/useReels';
import { useToast } from '@/hooks/useToast';
import type { ReelItem } from '@/services/social.service';
import { ReelSlide } from './reels/ReelSlide';
import { ReelUploadModal } from './reels/ReelUploadModal';
import { ReelCommentsModal } from './reels/ReelCommentsModal';

export function ReelsClient() {
  const toast = useToast();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const r = useReels(containerRef);
  const [confirmDeleteReel, setConfirmDeleteReel] = React.useState<ReelItem | null>(null);
  const { setActiveIndex, reels } = r;

  // Observe visible snap slide so mouse wheel, trackpad, and touch swipe switch playback smoothly
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container || reels.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const rawIdx = (entry.target as HTMLElement).dataset.reelIndex;
            const parsed = Number(rawIdx);
            if (Number.isInteger(parsed)) {
              setActiveIndex(parsed);
            }
          }
        }
      },
      { root: container, threshold: 0.6 }
    );

    const slides = container.querySelectorAll<HTMLElement>('[data-reel-index]');
    slides.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [reels.length, setActiveIndex]);

  const handleShare = (reel: ReelItem) => {
    const url = `${window.location.origin}/reels?id=${encodeURIComponent(reel.id)}`;
    void navigator.clipboard?.writeText(url).catch(() => undefined);
    toast.success('Đã sao chép liên kết Reels');
  };

  if (r.isLoading) {
    return (
      <div className="flex h-[calc(100dvh-124px)] items-center justify-center">
        <Skeleton className="aspect-[9/16] h-[min(78dvh,720px)] rounded-3xl" />
      </div>
    );
  }

  if (r.isError) {
    return (
      <div className="flex h-[calc(100dvh-124px)] items-center justify-center p-4">
        <div className="flex max-w-sm flex-col items-center gap-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center shadow-[var(--shadow-sm)]">
          <h1 className="text-lg font-bold text-[var(--danger)]">Không tải được Reels</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Máy chủ đang tạm thời gián đoạn. Vui lòng thử lại sau.
          </p>
          <Button variant="outline" size="sm" className="rounded-full" onClick={r.refetchReels}>
            Thử lại
          </Button>
        </div>
      </div>
    );
  }

  if (r.reels.length === 0) {
    return (
      <div className="flex h-[calc(100dvh-124px)] items-center justify-center py-4">
        <div className="relative flex aspect-[9/16] h-full max-h-[680px] max-w-[90vw] flex-col items-center justify-center overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-gradient-to-b from-[#0b0f19] via-[#111827] to-[#0f766e]/80 p-6 text-center text-white shadow-[var(--shadow-lg)]">
          <span className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-white/15 backdrop-blur">
            <Play className="h-8 w-8 fill-white" />
          </span>
          <h1 className="text-xl font-bold tracking-tight">Video Reels</h1>
          <p className="mt-2 max-w-[250px] text-sm text-white/80">
            Chưa có Reels nào. Hãy tải lên video ngắn đầu tiên để lướt liên tục!
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button
              variant="primary"
              size="sm"
              className="rounded-full"
              onClick={() => r.setUploadOpen(true)}
            >
              <Upload className="h-3.5 w-3.5" /> Đăng Reels
            </Button>
            <Link href="/">
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full text-white hover:bg-white/15 hover:text-white"
              >
                Bảng tin
              </Button>
            </Link>
          </div>
        </div>
        <ReelUploadModal
          open={r.uploadOpen}
          onClose={() => r.setUploadOpen(false)}
          uploading={r.uploading}
          progress={r.uploadProgress}
          onUpload={r.uploadReel}
        />
      </div>
    );
  }

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className="h-[calc(100dvh-124px)] overflow-y-scroll snap-y snap-mandatory overscroll-y-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {r.reels.map((reel, idx) => (
          <ReelSlide
            key={reel.id}
            reel={reel}
            index={idx}
            isActive={idx === r.safeIndex}
            muted={r.muted}
            isOwner={Boolean(r.currentUserId && reel.authorId === r.currentUserId)}
            onToggleMute={() => r.setMuted((m) => !m)}
            onOpenUpload={() => r.setUploadOpen(true)}
            onLike={(item) => r.toggleLike.mutate(item)}
            onOpenComments={(_item, i) => {
              r.setActiveIndex(i);
              r.setCommentsOpen(true);
            }}
            onBookmark={(item) => r.toggleBookmark.mutate(item)}
            onShare={handleShare}
            onDelete={setConfirmDeleteReel}
          />
        ))}
        {r.isFetchingNextPage && (
          <div className="flex h-24 items-center justify-center text-[var(--text-muted)]">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        )}
      </div>

      {/* Desktop quick scroll arrows */}
      {r.reels.length > 1 && (
        <div className="fixed bottom-8 right-6 z-20 hidden flex-col gap-2 lg:flex">
          <button
            type="button"
            onClick={r.goPrev}
            disabled={r.safeIndex === 0}
            aria-label="Video trước (Phím lên)"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 shadow-md backdrop-blur hover:bg-[var(--bg-surface)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronUp className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={r.goNext}
            disabled={r.safeIndex >= r.reels.length - 1 && !r.hasNextPage}
            aria-label="Video tiếp theo (Phím xuống)"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 shadow-md backdrop-blur hover:bg-[var(--bg-surface)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronDown className="h-5 w-5" />
          </button>
        </div>
      )}

      <ReelUploadModal
        open={r.uploadOpen}
        onClose={() => r.setUploadOpen(false)}
        uploading={r.uploading}
        progress={r.uploadProgress}
        onUpload={r.uploadReel}
      />

      <ReelCommentsModal
        open={r.commentsOpen}
        onClose={() => r.setCommentsOpen(false)}
        comments={r.comments}
        commentText={r.commentText}
        onCommentTextChange={r.setCommentText}
        submitting={r.postComment.isPending}
        onSubmit={(content) => r.postComment.mutate(content)}
      />

      <Modal
        open={Boolean(confirmDeleteReel)}
        onClose={() => setConfirmDeleteReel(null)}
        title="Xóa video Reels?"
        description="Video này sẽ bị gỡ khỏi trang cá nhân và bảng tin Reels."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={() => setConfirmDeleteReel(null)}
          >
            Hủy
          </Button>
          <Button
            variant="danger"
            size="sm"
            className="rounded-full"
            loading={r.deleteReel.isPending}
            onClick={() => {
              if (!confirmDeleteReel) return;
              r.deleteReel.mutate(confirmDeleteReel.id, {
                onSuccess: () => setConfirmDeleteReel(null),
              });
            }}
          >
            Xóa video
          </Button>
        </div>
      </Modal>
    </div>
  );
}
