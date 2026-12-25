'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Send, Trash2 } from 'lucide-react';
import { Badge, Button, Card } from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { ApiError } from '@/lib/http/api-error';
import { socialService } from '@/services/social.service';

export function DraftsTab() {
  const qc = useQueryClient();
  const toast = useToast();
  const [content, setContent] = React.useState('');
  const [scheduledAt, setScheduledAt] = React.useState('');

  const { data: drafts = [] } = useQuery({
    queryKey: ['creator', 'drafts'],
    queryFn: () => socialService.getDrafts(),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      socialService.saveDraft({
        content: content.trim(),
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      }),
    onSuccess: () => {
      setContent('');
      setScheduledAt('');
      qc.invalidateQueries({ queryKey: ['creator', 'drafts'] });
      toast.success(scheduledAt ? 'Đã lên lịch đăng bài' : 'Đã lưu bản nháp');
    },
    onError: (err) =>
      toast.error('Chưa thể lưu', err instanceof ApiError ? err.message : undefined),
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => socialService.publishDraft(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['creator', 'drafts'] });
      qc.invalidateQueries({ queryKey: ['feed'] });
      toast.success('Đã xuất bản bài viết');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => socialService.deleteDraft(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['creator', 'drafts'] });
      toast.success('Đã xóa bản nháp');
    },
  });

  return (
    <div className="space-y-4">
      <Card className="rounded-2xl p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!content.trim()) return;
            saveMutation.mutate();
          }}
          className="space-y-3"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <CalendarClock className="h-4 w-4 text-[var(--accent-primary)]" /> Tạo nháp hoặc hẹn giờ đăng
          </h2>
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Soạn nội dung bài viết để lưu nháp hoặc hẹn giờ xuất bản..."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="h-9 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs"
            />
            <Button type="submit" size="sm" loading={saveMutation.isPending} className="rounded-full">
              {scheduledAt ? 'Hẹn giờ đăng' : 'Lưu bản nháp'}
            </Button>
          </div>
        </form>
      </Card>

      <div className="space-y-2.5">
        {drafts.length === 0 ? (
          <Card className="rounded-2xl p-6 text-center text-sm text-[var(--text-muted)]">
            Chưa có bản nháp hoặc bài hẹn giờ nào.
          </Card>
        ) : (
          drafts.map((d) => (
            <Card key={d.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl p-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant={d.status === 'PUBLISHED' ? 'success' : d.status === 'SCHEDULED' ? 'warning' : 'default'}>
                    {d.status === 'PUBLISHED' ? 'Đã đăng' : d.status === 'SCHEDULED' ? 'Đã lên lịch' : 'Bản nháp'}
                  </Badge>
                  {d.scheduledAt && (
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Hẹn: {new Date(d.scheduledAt).toLocaleString('vi-VN')}
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-wrap text-sm">{d.content}</p>
              </div>
              {d.status !== 'PUBLISHED' && (
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="primary" onClick={() => publishMutation.mutate(d.id)}>
                    <Send className="h-3.5 w-3.5" /> Đăng ngay
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => deleteMutation.mutate(d.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                  </Button>
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
