'use client';

import Link from 'next/link';
import {
  Bookmark,
  Flag,
  Heart,
  MessageCircle,
  Pencil,
  Repeat2,
  Share2,
  Trash2,
} from 'lucide-react';
import { Avatar, Button, Card } from '@/components/ui';
import { ReportModal } from '@/components/social/ReportModal';
import { usePostInteractions } from '@/hooks/usePostInteractions';
import type { PostDetail } from '@/services/social.service';
import { PostBody } from './PostBody';
import { cn } from '@/lib/cn';

export function PostCard({
  post,
  currentUserId,
  onDeleted,
}: {
  post: PostDetail;
  currentUserId?: string | null;
  onDeleted?: (postId: string) => void;
}) {
  const p = usePostInteractions(post, onDeleted);
  const isOwner = Boolean(currentUserId && post.authorId && currentUserId === post.authorId);

  return (
    <>
      <Card className="space-y-3.5 rounded-2xl p-4 sm:p-5 transition-colors hover:border-[var(--border-strong)]">
        <div className="flex items-start justify-between gap-3">
          <Link
            href={`/u/${encodeURIComponent(post.authorUsername)}`}
            className="flex min-w-0 items-center gap-3"
          >
            <Avatar src={post.authorAvatar} name={post.authorName} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold hover:underline">{post.authorName}</p>
              <p className="truncate text-xs text-[var(--text-muted)]">
                @{post.authorUsername} · {new Date(post.createdAt).toLocaleString('vi-VN')}
              </p>
            </div>
          </Link>
          <div className="flex items-center gap-1">
            {isOwner ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    p.setEditDraft(post.content);
                    p.setEditing((v) => !v);
                  }}
                  aria-label="Sửa bài viết"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--accent-primary-soft)] hover:text-[var(--accent-primary)] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={p.handleDelete}
                  aria-label="Xóa bài viết"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => p.setReportOpen(true)}
                aria-label="Báo cáo bài viết"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--warning-soft)] hover:text-[var(--warning)] cursor-pointer"
              >
                <Flag className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {p.editing ? (
          <div className="space-y-2">
            <textarea
              rows={3}
              value={p.editDraft}
              onChange={(e) => p.setEditDraft(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => p.setEditing(false)}>
                Hủy
              </Button>
              <Button size="sm" variant="primary" loading={p.savingEdit} onClick={() => void p.handleSaveEdit()}>
                Lưu
              </Button>
            </div>
          </div>
        ) : (
          <PostBody
            post={post}
            cwRevealed={p.cwRevealed}
            onRevealCw={() => p.setCwRevealed(true)}
            poll={p.poll}
            onVote={p.handleVote}
          />
        )}

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-5">
            <Link
              href={`/post/${post.id}`}
              className="inline-flex items-center gap-1.5 hover:text-[var(--accent-primary)]"
            >
              <MessageCircle className="h-4 w-4" />
              <span className="tabular-nums">{post.repliesCount ?? 0}</span>
            </Link>
            <button
              type="button"
              onClick={p.handleToggleRepost}
              className={cn(
                'inline-flex items-center gap-1.5 cursor-pointer',
                p.reposted
                  ? 'text-[var(--repost-active)] font-semibold'
                  : 'hover:text-[var(--repost-active)]'
              )}
            >
              <Repeat2 className="h-4 w-4" />
              <span className="tabular-nums">{p.repostsCount}</span>
            </button>
            <button
              type="button"
              onClick={p.handleToggleLike}
              className={cn(
                'inline-flex items-center gap-1.5 cursor-pointer',
                p.liked
                  ? 'text-[var(--like-active)] font-semibold'
                  : 'hover:text-[var(--like-active)]'
              )}
            >
              <Heart className={cn('h-4 w-4', p.liked && 'fill-current')} />
              <span className="tabular-nums">{p.likesCount}</span>
            </button>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={p.handleToggleBookmark}
              aria-label="Lưu bài viết"
              className={cn(
                'hover:text-[var(--accent-primary)] cursor-pointer',
                p.bookmarked && 'text-[var(--accent-primary)]'
              )}
            >
              <Bookmark className={cn('h-4 w-4', p.bookmarked && 'fill-current')} />
            </button>
            <button
              type="button"
              onClick={p.handleShare}
              aria-label="Sao chép liên kết"
              className="hover:text-[var(--accent-primary)] cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Card>

      <ReportModal
        open={p.reportOpen}
        onClose={() => p.setReportOpen(false)}
        targetType="POST"
        targetId={post.id}
        targetLabel={`Bài viết của @${post.authorUsername}`}
      />
    </>
  );
}
