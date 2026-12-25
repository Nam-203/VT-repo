'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bookmark, Heart, MessageCircle, Play, Share2, Trash2, Upload, Volume2, VolumeX } from 'lucide-react';
import { Avatar, Button } from '@/components/ui';
import type { ReelItem } from '@/services/social.service';
import { cn } from '@/lib/cn';
import { toVideoStreamUrl } from '@/lib/media';

interface ReelSlideProps {
  reel: ReelItem;
  index: number;
  isActive: boolean;
  muted: boolean;
  isOwner?: boolean;
  onToggleMute: () => void;
  onOpenUpload: () => void;
  onLike: (reel: ReelItem) => void;
  onOpenComments: (reel: ReelItem, index: number) => void;
  onBookmark: (reel: ReelItem) => void;
  onShare: (reel: ReelItem) => void;
  onDelete?: (reel: ReelItem) => void;
}

export function ReelSlide({
  reel,
  index,
  isActive,
  muted,
  isOwner,
  onToggleMute,
  onOpenUpload,
  onLike,
  onOpenComments,
  onBookmark,
  onShare,
  onDelete,
}: ReelSlideProps) {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [paused, setPaused] = React.useState(false);
  const [progress, setProgress] = React.useState(0);

  React.useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isActive && !paused) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [isActive, paused]);

  const handleTogglePlay = () => {
    setPaused((prev) => !prev);
  };

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    video.currentTime = ratio * video.duration;
    setProgress(ratio * 100);
  };

  return (
    <section
      data-reel-index={index}
      className="flex h-[calc(100dvh-124px)] min-h-[520px] w-full snap-start snap-always items-center justify-center py-2"
    >
      <div className="flex h-full max-h-[780px] items-end gap-4">
        <div
          onClick={handleTogglePlay}
          className="relative flex aspect-[9/16] h-full max-w-[92vw] cursor-pointer items-center justify-center overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-black text-white shadow-[var(--shadow-lg)]"
        >
          <video
            ref={videoRef}
            src={toVideoStreamUrl(reel.videoUrl)}
            playsInline
            loop
            muted={muted}
            controlsList="nodownload"
            onContextMenu={(e) => e.preventDefault()}
            preload={isActive ? 'auto' : 'metadata'}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration > 0) setProgress((v.currentTime / v.duration) * 100);
            }}
            className="h-full w-full object-cover"
          />

          {paused && (
            <span className="pointer-events-none absolute inline-flex h-16 w-16 items-center justify-center rounded-full bg-black/45 backdrop-blur-sm">
              <Play className="h-8 w-8 fill-white text-white" />
            </span>
          )}

          {/* Top overlay controls */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2"
          >
            <Button
              variant="primary"
              size="sm"
              className="rounded-full shadow"
              onClick={onOpenUpload}
            >
              <Upload className="h-3.5 w-3.5" /> Đăng Reels
            </Button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur hover:bg-black/75 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          {/* Mobile overlaid action buttons */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-16 right-2.5 flex flex-col items-center gap-3 sm:hidden"
          >
            <button
              type="button"
              onClick={() => onLike(reel)}
              aria-label="Thích"
              className={cn(
                'flex flex-col items-center gap-0.5 text-white drop-shadow cursor-pointer',
                reel.isLiked && 'text-[var(--danger)]'
              )}
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/40 backdrop-blur">
                <Heart className={cn('h-5 w-5', reel.isLiked && 'fill-current')} />
              </span>
              <span className="text-[11px] font-semibold tabular-nums">{reel.likesCount}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenComments(reel, index)}
              aria-label="Bình luận"
              className="flex flex-col items-center gap-0.5 text-white drop-shadow cursor-pointer"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/40 backdrop-blur">
                <MessageCircle className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-semibold tabular-nums">{reel.commentsCount}</span>
            </button>
            <button
              type="button"
              onClick={() => onBookmark(reel)}
              aria-label="Lưu"
              className={cn(
                'flex flex-col items-center gap-0.5 text-white drop-shadow cursor-pointer',
                reel.isBookmarked && 'text-[#60a5fa]'
              )}
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/40 backdrop-blur">
                <Bookmark className={cn('h-5 w-5', reel.isBookmarked && 'fill-current')} />
              </span>
              <span className="text-[11px] font-semibold tabular-nums">{reel.bookmarksCount}</span>
            </button>
            <button
              type="button"
              onClick={() => onShare(reel)}
              aria-label="Chia sẻ"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
            </button>
            {isOwner && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(reel)}
                aria-label="Xóa Reels"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur hover:bg-[var(--danger)] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Caption & author overlay */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-2.5 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-4 pb-2 pt-10 pr-14 sm:pr-4"
          >
            <Link
              href={`/u/${encodeURIComponent(reel.authorUsername)}`}
              className="inline-flex items-center gap-2 hover:underline"
            >
              <Avatar src={reel.authorAvatar} name={reel.authorName} size="xs" />
              <span className="text-xs font-semibold">{reel.authorName}</span>
              <span className="text-[11px] text-white/75">@{reel.authorUsername}</span>
            </Link>
            {reel.caption && (
              <p className="mt-1.5 line-clamp-2 text-xs text-white/95">{reel.caption}</p>
            )}
            <p className="mt-1 text-[11px] text-white/70">{reel.viewsCount} lượt xem</p>
          </div>

          {/* Thin clickable progress bar (never blocks wheel/touch scrolling!) */}
          <div
            onClick={handleScrub}
            role="slider"
            aria-label="Tiến độ video"
            aria-valuenow={Math.round(progress)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="absolute inset-x-0 bottom-0 h-2.5 cursor-pointer bg-black/20"
          >
            <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
              <div
                className="h-full bg-white transition-all duration-100"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Desktop side action column */}
        <div className="hidden flex-col items-center gap-3.5 pb-4 sm:flex">
          <button
            type="button"
            onClick={() => onLike(reel)}
            aria-label="Thích"
            className={cn(
              'flex flex-col items-center gap-1 cursor-pointer',
              reel.isLiked ? 'text-[var(--danger)]' : 'text-[var(--text-secondary)] hover:text-[var(--danger)]'
            )}
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
              <Heart className={cn('h-5 w-5', reel.isLiked && 'fill-current')} />
            </span>
            <span className="text-[11px] font-medium tabular-nums">{reel.likesCount}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenComments(reel, index)}
            aria-label="Bình luận"
            className="flex flex-col items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
              <MessageCircle className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-medium tabular-nums">{reel.commentsCount}</span>
          </button>
          <button
            type="button"
            onClick={() => onBookmark(reel)}
            aria-label="Lưu"
            className={cn(
              'flex flex-col items-center gap-1 cursor-pointer',
              reel.isBookmarked ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--accent-primary)]'
            )}
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
              <Bookmark className={cn('h-5 w-5', reel.isBookmarked && 'fill-current')} />
            </span>
            <span className="text-[11px] font-medium tabular-nums">{reel.bookmarksCount}</span>
          </button>
          <button
            type="button"
            onClick={() => onShare(reel)}
            aria-label="Chia sẻ"
            className="flex flex-col items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
              <Share2 className="h-5 w-5" />
            </span>
          </button>
          {isOwner && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(reel)}
              aria-label="Xóa Reels"
              className="flex flex-col items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--danger)] cursor-pointer"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
                <Trash2 className="h-5 w-5" />
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
