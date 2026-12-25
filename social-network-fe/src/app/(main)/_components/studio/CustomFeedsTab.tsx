'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layers, Plus, Trash2 } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { PostCard } from '@/components/social/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { socialService } from '@/services/social.service';

export function CustomFeedsTab() {
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const currentUserId = user?.id ?? user?.userId ?? null;
  const [name, setName] = React.useState('');
  const [tagsRaw, setTagsRaw] = React.useState('');
  const [activeFeedId, setActiveFeedId] = React.useState<string | null>(null);

  const { data: feeds = [] } = useQuery({
    queryKey: ['custom-feeds'],
    queryFn: () => socialService.getCustomFeeds(),
  });

  const { data: feedPosts = [] } = useQuery({
    queryKey: ['custom-feed-posts', activeFeedId],
    enabled: Boolean(activeFeedId),
    queryFn: () => socialService.getCustomFeedPosts(activeFeedId!),
  });

  const createFeed = useMutation({
    mutationFn: () =>
      socialService.createCustomFeed({
        name: name.trim(),
        hashtags: tagsRaw
          .split(/[\s,]+/)
          .map((t) => t.replace(/^#/, '').trim())
          .filter(Boolean),
      }),
    onSuccess: (res) => {
      setName('');
      setTagsRaw('');
      if (res.data?.id) setActiveFeedId(res.data.id);
      qc.invalidateQueries({ queryKey: ['custom-feeds'] });
      toast.success('Đã tạo bảng tin tùy chỉnh');
    },
  });

  const deleteFeed = useMutation({
    mutationFn: (id: string) => socialService.deleteCustomFeed(id),
    onSuccess: (_res, id) => {
      if (activeFeedId === id) setActiveFeedId(null);
      qc.invalidateQueries({ queryKey: ['custom-feeds'] });
      toast.success('Đã xóa bảng tin');
    },
  });

  return (
    <div className="space-y-4">
      <Card className="rounded-2xl p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            createFeed.mutate();
          }}
          className="space-y-3"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Layers className="h-4 w-4 text-[var(--accent-primary)]" /> Tạo bảng tin tùy chỉnh
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tên bảng tin (vd: Công nghệ VN)"
              className="h-9 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <input
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="Hashtags (vd: #nestjs #react #vietnam)"
              className="h-9 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <Button type="submit" size="sm" loading={createFeed.isPending} className="rounded-full">
            <Plus className="h-3.5 w-3.5" /> Tạo bảng tin
          </Button>
        </form>
      </Card>

      {feeds.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {feeds.map((f) => (
            <div
              key={f.id}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs"
            >
              <button
                type="button"
                onClick={() => setActiveFeedId(f.id)}
                className={
                  activeFeedId === f.id
                    ? 'font-bold text-[var(--accent-primary)] cursor-pointer'
                    : 'font-medium cursor-pointer'
                }
              >
                {f.name}
              </button>
              <button
                type="button"
                onClick={() => deleteFeed.mutate(f.id)}
                aria-label="Xóa bảng tin"
                className="ml-1 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {activeFeedId && (
        <div className="space-y-3">
          {feedPosts.length === 0 ? (
            <Card className="rounded-2xl p-6 text-center text-sm text-[var(--text-muted)]">
              Chưa có bài viết nào khớp với bảng tin này.
            </Card>
          ) : (
            feedPosts.map((p) => (
              <PostCard key={p.id} post={p} currentUserId={currentUserId} />
            ))
          )}
        </div>
      )}
    </div>
  );
}
