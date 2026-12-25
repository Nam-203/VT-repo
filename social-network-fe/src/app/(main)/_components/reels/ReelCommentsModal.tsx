'use client';

import { Button, Modal } from '@/components/ui';
import type { ReelCommentItem } from '@/services/social.service';

interface ReelCommentsModalProps {
  open: boolean;
  onClose: () => void;
  comments: ReelCommentItem[];
  commentText: string;
  onCommentTextChange: (val: string) => void;
  submitting: boolean;
  onSubmit: (content: string) => void;
}

export function ReelCommentsModal({
  open,
  onClose,
  comments,
  commentText,
  onCommentTextChange,
  submitting,
  onSubmit,
}: ReelCommentsModalProps) {
  return (
    <Modal open={open} onClose={onClose} title={`Bình luận (${comments.length})`}>
      <div className="space-y-4">
        <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
          {comments.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--text-muted)]">
              Chưa có bình luận nào. Hãy là người đầu tiên!
            </p>
          ) : (
            comments.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50 px-3 py-2 text-sm"
              >
                <p className="text-xs font-semibold">
                  {c.authorName}{' '}
                  <span className="font-normal text-[var(--text-muted)]">@{c.authorUsername}</span>
                </p>
                <p className="mt-0.5 text-[var(--text-primary)]">{c.content}</p>
              </div>
            ))
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!commentText.trim()) return;
            onSubmit(commentText.trim());
          }}
          className="flex gap-2"
        >
          <input
            value={commentText}
            onChange={(e) => onCommentTextChange(e.target.value)}
            placeholder="Viết bình luận..."
            className="h-9 flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <Button type="submit" size="sm" loading={submitting} className="rounded-full px-4">
            Gửi
          </Button>
        </form>
      </div>
    </Modal>
  );
}
