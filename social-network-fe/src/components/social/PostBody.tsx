'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import type { PostDetail } from '@/services/social.service';
import { cn } from '@/lib/cn';
import { toVideoStreamUrl } from '@/lib/media';

function renderRichText(text: string) {
  const parts = text.split(/(#[a-zA-Z0-9_\u00C0-\u1EF9]+|@[a-zA-Z0-9_]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('#')) {
      return (
        <Link
          key={idx}
          href={`/explore?q=${encodeURIComponent(part)}`}
          className="font-medium text-[var(--accent-primary)] hover:underline"
        >
          {part}
        </Link>
      );
    }
    if (part.startsWith('@')) {
      return (
        <Link
          key={idx}
          href={`/u/${encodeURIComponent(part.slice(1))}`}
          className="font-medium text-[var(--accent-primary)] hover:underline"
        >
          {part}
        </Link>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

interface PostBodyProps {
  post: PostDetail;
  cwRevealed: boolean;
  onRevealCw: () => void;
  poll: PostDetail['poll'];
  onVote: (optionId: string) => void;
}

export function PostBody({
  post,
  cwRevealed,
  onRevealCw,
  poll,
  onVote,
}: PostBodyProps) {
  const router = useRouter();

  if (!cwRevealed && post.contentWarning) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-soft)] px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-[var(--warning)]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span className="font-medium">Cảnh báo nội dung: {post.contentWarning}</span>
        </div>
        <Button size="sm" variant="outline" className="rounded-full" onClick={onRevealCw}>
          Xem nội dung
        </Button>
      </div>
    );
  }

  return (
    <>
      {post.contentWarning && <Badge variant="warning">CW: {post.contentWarning}</Badge>}
      {post.content && (
        <div
          className="block cursor-pointer"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a')) return;
            router.push(`/post/${post.id}`);
          }}
        >
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[var(--text-primary)]">
            {renderRichText(post.content)}
          </p>
        </div>
      )}

      {post.media && post.media.length > 0 && (
        <div
          className={cn(
            'grid gap-2 overflow-hidden rounded-2xl',
            post.media.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
          )}
        >
          {post.media.map((m) =>
            m.type === 'VIDEO' ? (
              <video
                key={m.id}
                src={toVideoStreamUrl(m.url)}
                controls
                playsInline
                controlsList="nodownload"
                onContextMenu={(e) => e.preventDefault()}
                preload="metadata"
                className="max-h-96 w-full rounded-xl bg-black object-cover"
              />
            ) : (
              <div
                key={m.id}
                className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[var(--bg-surface-muted)]"
              >
                <Image
                  src={m.url}
                  alt={m.alt ?? 'Hình ảnh bài viết'}
                  fill
                  unoptimized={m.url.startsWith('/api/') || m.url.includes('localhost')}
                  sizes="(max-width: 768px) 100vw, 720px"
                  className="object-cover"
                />
              </div>
            )
          )}
        </div>
      )}

      {poll && (
        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50 p-3.5">
          {poll.options.map((opt) => {
            const pct =
              poll.totalVotes > 0 ? Math.round((opt.votesCount / poll.totalVotes) * 100) : 0;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onVote(opt.id)}
                className="relative flex w-full items-center justify-between overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-left text-sm transition-colors hover:border-[var(--accent-primary)] cursor-pointer"
              >
                <span
                  className="absolute inset-y-0 left-0 bg-[var(--accent-primary-soft)] transition-all"
                  style={{ width: `${pct}%` }}
                />
                <span className="relative z-10 font-medium">{opt.text}</span>
                <span className="relative z-10 text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                  {pct}%
                </span>
              </button>
            );
          })}
          <p className="text-xs text-[var(--text-muted)]">{poll.totalVotes} lượt bình chọn</p>
        </div>
      )}

      {post.quotedPost && (
        <Link
          href={`/post/${post.quotedPost.id}`}
          className="block rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 p-3 text-sm transition-colors hover:border-[var(--accent-primary)]/40"
        >
          <p className="font-semibold">
            {post.quotedPost.authorName}{' '}
            <span className="font-normal text-[var(--text-muted)]">
              @{post.quotedPost.authorUsername}
            </span>
          </p>
          <p className="mt-1 line-clamp-3 text-[var(--text-secondary)]">
            {post.quotedPost.content}
          </p>
        </Link>
      )}
    </>
  );
}
