'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { PostCard } from '@/components/social/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { usePostDetailQuery, usePostRepliesQuery } from '@/hooks/queries/useSocialQueries';
import { socialService, type AiAssistResponse } from '@/services/social.service';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';

export function PostDetailClient({ id }: { id: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const currentUserId = user?.id ?? user?.userId ?? null;
  const [replyText, setReplyText] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [summarizing, setSummarizing] = React.useState(false);
  const [summary, setSummary] = React.useState<AiAssistResponse | null>(null);

  const { data: post, isLoading } = usePostDetailQuery(id);
  const { data: replies = [] } = usePostRepliesQuery(id);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setSending(true);
    try {
      await socialService.replyPost(id, replyText.trim());
      setReplyText('');
      qc.invalidateQueries({ queryKey: ['post', id] });
      qc.invalidateQueries({ queryKey: ['post-replies', id] });
      toast.success('Đã gửi bình luận');
    } catch (err) {
      toast.error(
        'Chưa thể gửi bình luận',
        err instanceof ApiError ? err.message : 'Vui lòng đăng nhập và thử lại.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSummarize = async () => {
    setSummarizing(true);
    try {
      const res = await socialService.aiAssist({ mode: 'summarize', postId: id });
      if (res.data) setSummary(res.data);
    } catch (err) {
      toast.error(
        'Chưa thể tóm tắt bài viết',
        err instanceof ApiError ? err.message : 'Vui lòng đăng nhập và thử lại.'
      );
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" /> Quay về bảng tin
        </Link>
        {post && (
          <Button
            size="sm"
            variant="outline"
            loading={summarizing}
            onClick={() => void handleSummarize()}
            className="rounded-full"
          >
            <Sparkles className="h-3.5 w-3.5" /> Tóm tắt AI
          </Button>
        )}
      </div>

      {summary && (
        <Card className="space-y-1.5 rounded-2xl border-[var(--accent-primary)]/30 bg-[var(--accent-primary-soft)]/40 p-4 text-sm">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-primary)]">
            <Sparkles className="h-3.5 w-3.5" /> Tóm tắt thảo luận
          </p>
          <p className="whitespace-pre-wrap text-[var(--text-primary)]">{summary.suggestion}</p>
          <p className="text-[11px] text-[var(--text-muted)]">{summary.note}</p>
        </Card>
      )}

      {isLoading ? (
        <Card className="space-y-3 rounded-2xl p-5">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-20 w-full" />
        </Card>
      ) : !post ? (
        <Card className="rounded-2xl p-6">
          <EmptyState
            title="Không tìm thấy bài viết"
            description="Bài viết có thể đã bị xóa hoặc bạn không có quyền xem."
          />
        </Card>
      ) : (
        <PostCard
          post={post}
          currentUserId={currentUserId}
          onDeleted={() => router.push('/')}
        />
      )}

      <Card className="rounded-2xl p-4">
        <form onSubmit={handleReply} className="flex gap-2">
          <input
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Viết câu trả lời của bạn..."
            className="h-10 flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 text-sm focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
          <Button type="submit" size="sm" loading={sending} className="rounded-full px-5">
            Trả lời
          </Button>
        </form>
      </Card>

      {replies.length > 0 && (
        <div className="space-y-3">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Phản hồi ({replies.length})
          </h2>
          {replies.map((reply) => (
            <PostCard
              key={reply.id}
              post={reply}
              currentUserId={currentUserId}
              onDeleted={() => {
                qc.invalidateQueries({ queryKey: ['post-replies', id] });
                qc.invalidateQueries({ queryKey: ['post', id] });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
