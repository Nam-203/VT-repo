'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  BarChart2,
  Image as ImageIcon,
  PenSquare,
  Plus,
  Sparkles,
  Video,
} from 'lucide-react';
import { Avatar, Button } from '@/components/ui';
import type { ComposerMode, SelectedMediaItem } from '@/hooks/useHomeFeed';
import type { AuthUserProfile } from '@/store/slices/auth.slice';
import type { PublicSystemSettings } from '@/types/contracts';
import type { AiAssistMode } from '@/services/social.service';
import { ComposerMediaPreview } from './ComposerMediaPreview';
import { ComposerAiPanel } from './ComposerAiPanel';
import { cn } from '@/lib/cn';

const COMPOSER_MODES: { id: ComposerMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'post', label: 'Bài viết', icon: PenSquare },
  { id: 'reel', label: 'Reels 9:16', icon: Video },
  { id: 'poll', label: 'Bình chọn', icon: BarChart2 },
];

interface FeedComposerProps {
  config: PublicSystemSettings;
  user: AuthUserProfile | null;
  composerMode: ComposerMode;
  onModeChange: (mode: ComposerMode) => void;
  draft: string;
  onDraftChange: (val: string) => void;
  contentWarning: string;
  onContentWarningChange: (val: string) => void;
  cwOpen: boolean;
  onToggleCw: () => void;
  pollOptions: string[];
  onPollOptionsChange: (updater: (prev: string[]) => string[]) => void;
  selectedMedia: SelectedMediaItem[];
  uploadProgress: number | null;
  maxLength: number;
  maxImages: number;
  remaining: number;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  videoInputRef: React.RefObject<HTMLInputElement | null>;
  onSelectImages: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSelectVideo: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveMedia: (idx: number) => void;
  onSubmit: (e: React.FormEvent) => void;
  submitting: boolean;
  onOpenReels: () => void;
}

export function FeedComposer(p: FeedComposerProps) {
  const { config, user, composerMode, onModeChange, draft, onDraftChange, contentWarning, onContentWarningChange, cwOpen, onToggleCw, pollOptions, onPollOptionsChange, selectedMedia, uploadProgress, maxLength, maxImages, remaining, fileInputRef, videoInputRef, onSelectImages, onSelectVideo, onRemoveMedia, onSubmit, submitting, onOpenReels } = p;
  const [aiOpen, setAiOpen] = React.useState(false);

  const handleApplyAi = (mode: AiAssistMode, suggestion: string) => {
    onDraftChange(
      (mode === 'hashtags' ? `${draft.trim()} ${suggestion}`.trim() : suggestion).slice(0, maxLength)
    );
    setAiOpen(false);
  };

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-[var(--shadow-xs)]"
    >
      <div className="mb-3.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {COMPOSER_MODES.map(({ id, label, icon: Icon }) => {
          const active = composerMode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onModeChange(id)}
              className={cn(
                'relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                active
                  ? 'text-[var(--accent-primary)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]'
              )}
            >
              {active && (
                <motion.span
                  layoutId="composer-mode-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[var(--accent-primary-soft)]"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{label}</span>
            </button>
          );
        })}
      </div>

      {composerMode === 'reel' ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-muted)]/60 px-4 py-7 text-center">
          <span className="mb-2.5 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-secondary-soft)] text-[var(--accent-secondary)]">
            <Video className="h-5 w-5" />
          </span>
          <p className="text-sm font-semibold">Chia sẻ video ngắn dạng dọc 9:16</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Thời lượng {config['reel.min_duration_seconds']}–{config['reel.max_duration_seconds']} giây · Tối đa {config['reel.max_size_mb']}MB
          </p>
          <Button type="button" variant="primary" size="sm" className="mt-4 rounded-full" onClick={onOpenReels}>
            Mở không gian Reels
          </Button>
        </div>
      ) : (
        <div className="flex gap-3">
          <Avatar
            src={user?.avatarUrl}
            name={user?.displayName ?? user?.name ?? 'Khách'}
            size="md"
            className="hidden sm:inline-flex"
          />
          <div className="min-w-0 flex-1 space-y-3">
            {cwOpen && (
              <input
                value={contentWarning}
                onChange={(e) => onContentWarningChange(e.target.value)}
                placeholder="Nhãn cảnh báo nội dung (ví dụ: Spoiler, Nhạy cảm)..."
                className="h-9 w-full rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-soft)] px-3 text-xs text-[var(--warning)] placeholder:text-[var(--warning)]/70 focus:outline-none"
              />
            )}
            <textarea
              id="home-composer-textarea"
              rows={composerMode === 'poll' ? 2 : 3}
              value={draft}
              maxLength={maxLength}
              onChange={(e) => onDraftChange(e.target.value)}
              placeholder={
                composerMode === 'poll'
                  ? 'Đặt câu hỏi bình chọn cho cộng đồng...'
                  : 'Chia sẻ điều thú vị hôm nay... (#hashtag, @username)'
              }
              className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50 px-3.5 py-2.5 text-[15px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
            />

            <ComposerMediaPreview items={selectedMedia} onRemove={onRemoveMedia} />

            {aiOpen && (
              <ComposerAiPanel
                draft={draft}
                onApply={handleApplyAi}
                onClose={() => setAiOpen(false)}
              />
            )}

            {uploadProgress !== null && (
              <div className="space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent-primary)] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Đang tải tệp lên... {uploadProgress}%
                </p>
              </div>
            )}

            {composerMode === 'poll' && (
              <div className="space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                  {pollOptions.map((opt, idx) => (
                    <input
                      key={idx}
                      value={opt}
                      onChange={(e) =>
                        onPollOptionsChange((prev) =>
                          prev.map((item, i) => (i === idx ? e.target.value : item))
                        )
                      }
                      placeholder={`Lựa chọn ${idx + 1}`}
                      className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  ))}
                </div>
                {pollOptions.length < 4 && (
                  <button
                    type="button"
                    onClick={() => onPollOptionsChange((prev) => [...prev, ''])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm lựa chọn
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={onSelectImages}
                />
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                  hidden
                  onChange={onSelectVideo}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={selectedMedia.length >= maxImages}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5" /> <span>Ảnh ({selectedMedia.length}/{maxImages})</span>
                </button>
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  disabled={selectedMedia.length >= maxImages}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-secondary)] disabled:opacity-50 cursor-pointer"
                >
                  <Video className="h-3.5 w-3.5" /> <span>Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAiOpen((v) => !v)}
                  aria-label="Trợ lý AI"
                  title="Trợ lý AI"
                  className={cn(
                    'inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-surface-muted)] cursor-pointer',
                    aiOpen
                      ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--accent-primary)]'
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onToggleCw}
                  aria-label="Cảnh báo nội dung"
                  title="Cảnh báo nội dung (CW)"
                  className={cn(
                    'inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-surface-muted)] cursor-pointer',
                    cwOpen
                      ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--warning)]'
                  )}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="ml-auto flex items-center gap-3">
                <span className={cn('text-xs tabular-nums', remaining < 50 ? 'text-[var(--warning)] font-medium' : 'text-[var(--text-muted)]')}>
                  {draft.length}/{maxLength}
                </span>
                <Button type="submit" variant="primary" size="sm" loading={submitting} className="rounded-full px-5">
                  {uploadProgress !== null ? `${uploadProgress}%` : 'Đăng ngay'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
