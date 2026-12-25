'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Flag, Lock, MoreHorizontal, VolumeX } from 'lucide-react';
import { Avatar, Badge, Button, Card, EmptyState, Skeleton, Tabs } from '@/components/ui';
import { PostCard } from '@/components/social/PostCard';
import { ReportModal } from '@/components/social/ReportModal';
import { useAuth } from '@/hooks/useAuth';
import { usePublicProfileQuery } from '@/hooks/queries/useSocialQueries';
import { socialService } from '@/services/social.service';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';
import { toVideoStreamUrl } from '@/lib/media';

type PublicProfileTab = 'posts' | 'replies' | 'reels' | 'media';

export function PublicProfileClient({ username }: { username: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const currentUserId = user?.id ?? user?.userId ?? null;
  const [tab, setTab] = React.useState<PublicProfileTab>('posts');
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [reportOpen, setReportOpen] = React.useState(false);

  const { data: profile, isLoading, error } = usePublicProfileQuery(username);

  const postsQuery = useQuery({
    queryKey: ['user-posts', username, tab],
    enabled: Boolean(profile) && tab !== 'reels',
    queryFn: () =>
      socialService
        .getUserPosts(username, tab as 'posts' | 'replies' | 'media')
        .catch(() => []),
  });

  const reelsQuery = useQuery({
    queryKey: ['user-reels', username],
    enabled: Boolean(profile) && tab === 'reels',
    queryFn: () =>
      socialService.getReels(undefined, username).then((r) => r.items).catch(() => []),
  });

  const handleAction = async (action: 'follow' | 'block' | 'mute') => {
    if (!profile?.userId) return;
    try {
      if (action === 'follow' && (profile.isFollowing || profile.isRequested)) {
        await socialService.unfollowUser(profile.userId);
        toast.success(profile.isRequested ? 'Đã hủy yêu cầu theo dõi' : 'Đã hủy theo dõi');
      } else {
        const res = await socialService.userAction(profile.userId, action);
        const status = (res.data as { status?: string } | undefined)?.status;
        toast.success(
          action === 'follow'
            ? status === 'REQUESTED'
              ? 'Đã gửi yêu cầu theo dõi'
              : 'Đã theo dõi tài khoản'
            : action === 'block'
              ? 'Đã chặn tài khoản 2 chiều'
              : 'Đã tắt tiếng tài khoản'
        );
      }
      qc.invalidateQueries({ queryKey: ['profile', username] });
      qc.invalidateQueries({ queryKey: ['user-posts', username] });
      qc.invalidateQueries({ queryKey: ['user-reels', username] });
      setMenuOpen(false);
    } catch (err) {
      toast.error(
        'Chưa thể thực hiện',
        err instanceof ApiError ? err.message : 'Vui lòng đăng nhập và thử lại.'
      );
    }
  };

  const visiblePosts = postsQuery.data ?? [];

  return (
    <div className="space-y-5">
      {isLoading ? (
        <Card className="space-y-4 rounded-2xl">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-6 w-48" />
        </Card>
      ) : error || !profile ? (
        <Card className="rounded-2xl p-6">
          <EmptyState
            title={`Không tìm thấy @${username}`}
            description="Tài khoản này chưa tồn tại, đang ở chế độ riêng tư hoặc đã bị khóa."
          />
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden rounded-2xl p-0">
            <div className="relative h-36 overflow-hidden bg-gradient-to-r from-[#2563EB]/20 via-[#0D9488]/20 to-transparent">
              {profile.coverUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={profile.coverUrl} alt="Ảnh bìa" className="h-full w-full object-cover" />
              )}
            </div>
            <div className="px-5 pb-5">
              <div className="-mt-10 mb-3 flex items-end justify-between gap-3">
                <Avatar src={profile.avatarUrl} name={profile.displayName} size="xl" className="ring-4 ring-[var(--bg-surface)]" />
                <div className="relative flex items-center gap-2">
                  {currentUserId !== profile.userId && (
                    <Button
                      size="sm"
                      variant={profile.isFollowing || profile.isRequested ? 'outline' : 'primary'}
                      className="rounded-full"
                      onClick={() => handleAction('follow')}
                    >
                      {profile.isFollowing
                        ? 'Đang theo dõi'
                        : profile.isRequested
                          ? 'Đã gửi yêu cầu'
                          : 'Theo dõi'}
                    </Button>
                  )}
                  <Button size="icon" variant="outline" aria-label="Tùy chọn" onClick={() => setMenuOpen((v) => !v)}>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                  {menuOpen && (
                    <div className="absolute right-0 top-11 z-20 w-48 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-md)]">
                      <button type="button" onClick={() => handleAction('mute')} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[var(--bg-surface-muted)] cursor-pointer">
                        <VolumeX className="h-3.5 w-3.5" /> Tắt tiếng
                      </button>
                      <button type="button" onClick={() => handleAction('block')} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer">
                        <Ban className="h-3.5 w-3.5" /> Chặn 2 chiều
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setReportOpen(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[var(--warning)] hover:bg-[var(--warning-soft)] cursor-pointer"
                      >
                        <Flag className="h-3.5 w-3.5" /> Báo cáo tài khoản
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold">{profile.displayName}</h1>
                {profile.isPrivate && (
                  <Badge variant="default">
                    <Lock className="mr-1 h-3 w-3" /> Riêng tư
                  </Badge>
                )}
              </div>
              <p className="text-sm text-[var(--text-muted)]">@{profile.username}</p>
              {profile.bio && <p className="mt-2.5 text-sm text-[var(--text-secondary)]">{profile.bio}</p>}
              <div className="mt-4 flex gap-5 text-sm">
                <span><strong>{profile.followersCount ?? 0}</strong> <span className="text-[var(--text-muted)]">Người theo dõi</span></span>
                <span><strong>{profile.followingCount ?? 0}</strong> <span className="text-[var(--text-muted)]">Đang theo dõi</span></span>
              </div>
              <div className="mt-5">
                <Tabs layoutId="public-profile-tabs" value={tab} onChange={setTab} options={[{ id: 'posts', label: 'Bài viết' }, { id: 'replies', label: 'Trả lời' }, { id: 'reels', label: 'Reels' }, { id: 'media', label: 'Media' }]} />
              </div>
            </div>
          </Card>

          {tab === 'reels' ? (
            reelsQuery.isLoading ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><Skeleton className="aspect-[9/16] rounded-2xl" /><Skeleton className="aspect-[9/16] rounded-2xl" /></div>
            ) : (reelsQuery.data ?? []).length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {(reelsQuery.data ?? []).map((reel) => (
                  <Link key={reel.id} href={`/reels?id=${encodeURIComponent(reel.id)}`} className="group relative aspect-[9/16] overflow-hidden rounded-2xl bg-black">
                    <video src={toVideoStreamUrl(reel.videoUrl)} muted playsInline preload="metadata" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2.5 text-white">
                      <p className="line-clamp-2 text-[11px] font-medium">{reel.caption || 'Video Reels'}</p>
                      <p className="text-[10px] text-white/75">{reel.viewsCount} lượt xem</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <Card className="rounded-2xl p-6">
                <EmptyState title="Chưa có video Reels công khai" description="Video ngắn của tài khoản này sẽ hiển thị tại đây." />
              </Card>
            )
          ) : postsQuery.isLoading ? (
            <Card className="space-y-3 rounded-2xl p-5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </Card>
          ) : visiblePosts.length > 0 ? (
            <div className="space-y-4">
              {visiblePosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUserId={currentUserId}
                  onDeleted={() => qc.invalidateQueries({ queryKey: ['user-posts', username] })}
                />
              ))}
            </div>
          ) : (
            <Card className="rounded-2xl p-6">
              <EmptyState title="Chưa có nội dung công khai" description="Bài viết của tài khoản này sẽ hiển thị khi đủ quyền truy cập." />
            </Card>
          )}

          <ReportModal
            open={reportOpen}
            onClose={() => setReportOpen(false)}
            targetType="USER"
            targetId={profile.userId}
            targetLabel={`@${profile.username}`}
          />
        </>
      )}
    </div>
  );
}
