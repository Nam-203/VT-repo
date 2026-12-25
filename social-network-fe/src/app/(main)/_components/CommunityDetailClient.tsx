'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Shield, Users } from 'lucide-react';
import { Avatar, Badge, Button, Card, EmptyState, Skeleton, Tabs } from '@/components/ui';
import { PostCard } from '@/components/social/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { socialService } from '@/services/social.service';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';
import { CommunityModerationPanel } from './CommunityModerationPanel';

type CommunityDetailTab = 'posts' | 'members' | 'rules' | 'moderation';

export function CommunityDetailClient({ slug }: { slug: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? user?.userId ?? null;
  const [tab, setTab] = React.useState<CommunityDetailTab>('posts');
  const [draft, setDraft] = React.useState('');
  const [posting, setPosting] = React.useState(false);

  const detailQuery = useQuery({
    queryKey: ['community', slug],
    queryFn: () => socialService.getCommunityDetail(slug),
  });

  const postsQuery = useQuery({
    queryKey: ['community-posts', slug],
    enabled: tab === 'posts',
    queryFn: () => socialService.getCommunityPosts(slug).catch(() => []),
  });

  const membersQuery = useQuery({
    queryKey: ['community-members', slug],
    enabled: tab === 'members' || tab === 'moderation',
    queryFn: () => socialService.getCommunityMembers(slug).catch(() => []),
  });

  const community = detailQuery.data;
  const joined = Boolean(community?.isJoined);
  const isPending = community?.memberStatus === 'PENDING';
  const moderatorRole =
    community?.memberRole === 'OWNER' || community?.memberRole === 'MODERATOR'
      ? community.memberRole
      : null;

  const handleToggleJoin = async () => {
    try {
      await socialService.toggleCommunityMembership(slug, joined);
      qc.invalidateQueries({ queryKey: ['community', slug] });
      qc.invalidateQueries({ queryKey: ['community-members', slug] });
      qc.invalidateQueries({ queryKey: ['communities'] });
      toast.success(joined ? 'Đã rời cộng đồng' : 'Đã tham gia cộng đồng');
    } catch (err) {
      toast.error('Chưa thể thực hiện', err instanceof ApiError ? err.message : 'Vui lòng đăng nhập trước.');
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !community?.id) return;
    setPosting(true);
    try {
      await socialService.createPost({ content: draft.trim(), communityId: community.id });
      setDraft('');
      qc.invalidateQueries({ queryKey: ['community-posts', slug] });
      qc.invalidateQueries({ queryKey: ['feed', 'communities'] });
      toast.success('Đã đăng bài vào cộng đồng');
    } catch (err) {
      toast.error('Chưa thể đăng bài', err instanceof ApiError ? err.message : 'Vui lòng thử lại.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link href="/communities" className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
        <ArrowLeft className="h-4 w-4" /> Danh sách cộng đồng
      </Link>

      <Card className="overflow-hidden rounded-2xl p-0">
        <div className="h-28 bg-gradient-to-r from-[#2563EB]/25 via-[#0D9488]/20 to-transparent" />
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold">{community?.name ?? slug.replace(/-/g, ' ')}</h1>
                <Badge variant={community?.isPrivate ? 'warning' : 'info'}>
                  {community?.isPrivate ? 'Riêng tư' : 'Công khai'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                @{slug} · {community?.membersCount ?? 0} thành viên · {community?.postsCount ?? 0} bài viết
              </p>
              {community?.description && (
                <p className="mt-2 text-sm text-[var(--text-secondary)]">{community.description}</p>
              )}
            </div>
            <Button
              variant={joined || isPending ? 'outline' : 'primary'}
              size="sm"
              className="rounded-full"
              disabled={isPending}
              onClick={handleToggleJoin}
            >
              {isPending ? 'Đang chờ duyệt' : joined ? 'Đã tham gia' : 'Tham gia'}
            </Button>
          </div>
          <Tabs
            layoutId="community-detail-tabs"
            value={tab}
            onChange={setTab}
            options={[
              { id: 'posts', label: 'Bài viết' },
              { id: 'members', label: 'Thành viên' },
              { id: 'rules', label: 'Nội quy' },
              ...(moderatorRole ? [{ id: 'moderation' as const, label: 'Kiểm duyệt' }] : []),
            ]}
          />
        </div>
      </Card>

      {tab === 'posts' && (
        <div className="space-y-4">
          {isAuthenticated && joined && community?.id && (
            <Card className="rounded-2xl p-4">
              <form onSubmit={handleCreatePost} className="flex gap-2">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Chia sẻ với ${community.name}...`}
                  className="h-10 flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 text-sm focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                />
                <Button type="submit" size="sm" loading={posting} className="rounded-full px-5">
                  Đăng
                </Button>
              </form>
            </Card>
          )}
          {postsQuery.isLoading ? (
            <Card className="space-y-3 rounded-2xl p-5"><Skeleton className="h-5 w-40" /><Skeleton className="h-16 w-full" /></Card>
          ) : (postsQuery.data ?? []).length > 0 ? (
            (postsQuery.data ?? []).map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={currentUserId}
                onDeleted={() => qc.invalidateQueries({ queryKey: ['community-posts', slug] })}
              />
            ))
          ) : (
            <Card className="rounded-2xl p-6">
              <EmptyState icon={<Users className="h-9 w-9 text-[var(--text-muted)]" />} title="Chưa có bài viết nào" description="Tham gia cộng đồng để bắt đầu thảo luận cùng mọi người." />
            </Card>
          )}
        </div>
      )}

      {tab === 'members' && (
        <Card className="rounded-2xl p-4">
          {membersQuery.isLoading ? (
            <div className="space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
          ) : (membersQuery.data ?? []).length === 0 ? (
            <EmptyState icon={<Users className="h-9 w-9 text-[var(--text-muted)]" />} title="Danh sách thành viên trống" description="Chưa có thành viên nào hiển thị." />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {(membersQuery.data ?? []).map((m) => (
                <Link
                  key={m.userId}
                  href={`/u/${encodeURIComponent(m.username)}`}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 hover:bg-[var(--bg-surface-muted)]/50 rounded-xl px-2"
                >
                  <div className="flex items-center gap-3">
                    <Avatar src={m.avatarUrl} name={m.displayName} size="sm" />
                    <div>
                      <p className="text-sm font-semibold">{m.displayName}</p>
                      <p className="text-xs text-[var(--text-muted)]">@{m.username}</p>
                    </div>
                  </div>
                  <Badge variant={m.role === 'OWNER' ? 'info' : 'default'}>{m.role}</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'rules' && (
        <Card className="rounded-2xl p-6">
          <EmptyState
            icon={<Shield className="h-9 w-9 text-[var(--accent-secondary)]" />}
            title="Nội quy cộng đồng"
            description={
              community?.rules?.trim() ||
              'Tôn trọng thành viên, không spam, không đăng nội dung vi phạm pháp luật Việt Nam.'
            }
          />
        </Card>
      )}

      {tab === 'moderation' && moderatorRole && (
        <CommunityModerationPanel
          slug={slug}
          viewerRole={moderatorRole}
          members={membersQuery.data ?? []}
          membersLoading={membersQuery.isLoading}
        />
      )}
    </div>
  );
}
