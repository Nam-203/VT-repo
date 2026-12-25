'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Link as LinkIcon, MapPin, Settings, Trash2, User } from 'lucide-react';
import { Avatar, Button, Card, EmptyState, Modal, Skeleton, Tabs } from '@/components/ui';
import { PostCard } from '@/components/social/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { socialService } from '@/services/social.service';
import { useToast } from '@/hooks/useToast';
import { ApiError } from '@/lib/http/api-error';
import { toVideoStreamUrl } from '@/lib/media';
import { ProfileSocialModal, type SocialModalTab } from './profile/ProfileSocialModal';

type ProfileTab = 'posts' | 'replies' | 'reels' | 'media' | 'likes';

export function ProfileClient() {
  const qc = useQueryClient();
  const toast = useToast();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [tab, setTab] = React.useState<ProfileTab>('posts');
  const [socialModal, setSocialModal] = React.useState<SocialModalTab | null>(null);
  const [confirmDeleteReelId, setConfirmDeleteReelId] = React.useState<string | null>(null);

  const userId = user?.id ?? user?.userId ?? '';
  const username = user?.username ?? '';

  const userPostsQuery = useQuery({
    queryKey: ['user-posts', username, tab],
    enabled: Boolean(username) && tab !== 'reels',
    queryFn: () =>
      socialService
        .getUserPosts(username, tab as 'posts' | 'replies' | 'media' | 'likes')
        .catch(() => []),
  });

  const userReelsQuery = useQuery({
    queryKey: ['user-reels', username],
    enabled: Boolean(username) && tab === 'reels',
    queryFn: () =>
      socialService.getReels(undefined, username).then((r) => r.items).catch(() => []),
  });

  const followersQuery = useQuery({
    queryKey: ['social', 'followers', userId],
    enabled: socialModal === 'followers' && Boolean(userId),
    queryFn: () => socialService.getFollowers(userId).catch(() => []),
  });

  const followingQuery = useQuery({
    queryKey: ['social', 'following', userId],
    enabled: socialModal === 'following' && Boolean(userId),
    queryFn: () => socialService.getFollowing(userId).catch(() => []),
  });

  const requestsQuery = useQuery({
    queryKey: ['social', 'follow-requests'],
    enabled: socialModal === 'requests' && Boolean(userId),
    queryFn: () => socialService.getFollowRequests().catch(() => []),
  });

  const respondRequest = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'accept' | 'reject' }) =>
      socialService.respondFollowRequest(id, action),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['social', 'follow-requests'] });
      toast.success(vars.action === 'accept' ? 'Đã chấp nhận theo dõi' : 'Đã từ chối yêu cầu');
    },
    onError: () => toast.error('Chưa thể xử lý yêu cầu'),
  });

  const deleteReel = useMutation({
    mutationFn: (id: string) => socialService.deleteReel(id),
    onSuccess: () => {
      setConfirmDeleteReelId(null);
      qc.invalidateQueries({ queryKey: ['user-reels', username] });
      qc.invalidateQueries({ queryKey: ['reels'] });
      qc.invalidateQueries({ queryKey: ['bookmarks'] });
      toast.success('Đã xóa video Reels');
    },
    onError: (err) =>
      toast.error(
        'Chưa thể xóa video Reels',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.'
      ),
  });

  if (isLoading) {
    return (
      <Card className="space-y-4 rounded-2xl">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-72" />
      </Card>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <Card className="rounded-2xl p-8">
        <EmptyState
          icon={<User className="h-10 w-10 text-[var(--accent-primary)]" />}
          title="Hồ sơ cá nhân"
          description="Đăng nhập để quản lý trang cá nhân, bài viết, Reels đã đăng và quyền riêng tư của bạn."
          action={
            <div className="flex gap-2">
              <Link href="/login"><Button className="rounded-full">Đăng nhập</Button></Link>
              <Link href="/register"><Button variant="outline" className="rounded-full">Tạo tài khoản</Button></Link>
            </div>
          }
        />
      </Card>
    );
  }

  const displayName = user.displayName ?? user.name ?? 'Thành viên';

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden rounded-2xl p-0">
        <div className="relative h-36 overflow-hidden bg-gradient-to-r from-[#2563EB]/25 via-[#0D9488]/20 to-[#2563EB]/10">
          {user.coverUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={user.coverUrl} alt="Ảnh bìa" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="px-5 pb-5">
          <div className="-mt-10 mb-3 flex flex-wrap items-end justify-between gap-3">
            <Avatar src={user.avatarUrl} name={displayName} size="xl" className="ring-4 ring-[var(--bg-surface)]" />
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => setSocialModal('requests')}>
                Yêu cầu theo dõi
              </Button>
              <Link href="/settings">
                <Button variant="outline" size="sm" className="rounded-full">
                  <Settings className="h-3.5 w-3.5" /> Chỉnh sửa hồ sơ
                </Button>
              </Link>
            </div>
          </div>
          <h1 className="text-xl font-bold">{displayName}</h1>
          <p className="text-sm text-[var(--text-muted)]">{user.username ? `@${user.username}` : user.email}</p>
          {user.bio && <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">{user.bio}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
            {user.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {user.location}</span>}
            {user.website && (
              <a href={user.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline">
                <LinkIcon className="h-3.5 w-3.5" /> {user.website}
              </a>
            )}
            <span className="inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> Thành viên Vòng Tròn</span>
          </div>
          <div className="mt-4 flex gap-5 text-sm">
            <button type="button" onClick={() => setSocialModal('followers')} className="hover:underline cursor-pointer">
              <strong>{user.followersCount ?? 0}</strong> <span className="text-[var(--text-muted)]">Người theo dõi</span>
            </button>
            <button type="button" onClick={() => setSocialModal('following')} className="hover:underline cursor-pointer">
              <strong>{user.followingCount ?? 0}</strong> <span className="text-[var(--text-muted)]">Đang theo dõi</span>
            </button>
          </div>
          <div className="mt-5">
            <Tabs
              layoutId="my-profile-tabs"
              value={tab}
              onChange={setTab}
              options={[
                { id: 'posts', label: 'Bài viết' },
                { id: 'replies', label: 'Trả lời' },
                { id: 'reels', label: 'Reels' },
                { id: 'media', label: 'Media' },
                { id: 'likes', label: 'Thích' },
              ]}
            />
          </div>
        </div>
      </Card>

      {tab === 'reels' ? (
        userReelsQuery.isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><Skeleton className="aspect-[9/16] rounded-2xl" /><Skeleton className="aspect-[9/16] rounded-2xl" /></div>
        ) : (userReelsQuery.data ?? []).length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {(userReelsQuery.data ?? []).map((reel) => (
              <div key={reel.id} className="group relative aspect-[9/16] overflow-hidden rounded-2xl bg-black">
                <Link href={`/reels?id=${encodeURIComponent(reel.id)}`} className="block h-full w-full">
                  <video src={toVideoStreamUrl(reel.videoUrl)} muted playsInline preload="metadata" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2.5 text-white">
                    <p className="line-clamp-2 text-[11px] font-medium">{reel.caption || 'Video Reels'}</p>
                    <p className="text-[10px] text-white/75">{reel.viewsCount} lượt xem</p>
                  </div>
                </Link>
                <button
                  type="button"
                  aria-label="Xóa Reels"
                  onClick={() => setConfirmDeleteReelId(reel.id)}
                  className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition-colors hover:bg-[var(--danger)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <Card className="rounded-2xl p-6">
            <EmptyState title="Chưa có video Reels nào" description="Những video ngắn bạn đăng sẽ xuất hiện tại đây." />
          </Card>
        )
      ) : userPostsQuery.isLoading ? (
        <Card className="space-y-3 rounded-2xl p-5"><Skeleton className="h-5 w-40" /><Skeleton className="h-16 w-full rounded-xl" /></Card>
      ) : (userPostsQuery.data ?? []).length > 0 ? (
        <div className="space-y-4">
          {(userPostsQuery.data ?? []).map((post) => (
            <PostCard key={post.id} post={post} currentUserId={userId} onDeleted={() => qc.invalidateQueries({ queryKey: ['user-posts', username] })} />
          ))}
        </div>
      ) : (
        <Card className="rounded-2xl p-6">
          <EmptyState title="Chưa có nội dung ở mục này" description="Những bài viết, câu trả lời và lượt thích của bạn sẽ xuất hiện tại đây." />
        </Card>
      )}

      <ProfileSocialModal
        socialModal={socialModal}
        onChangeTab={setSocialModal}
        onClose={() => setSocialModal(null)}
        followers={followersQuery.data ?? []}
        following={followingQuery.data ?? []}
        requests={requestsQuery.data ?? []}
        onRespondRequest={(id, action) => respondRequest.mutate({ id, action })}
      />

      <Modal
        open={Boolean(confirmDeleteReelId)}
        onClose={() => setConfirmDeleteReelId(null)}
        title="Xóa video Reels?"
        description="Video này sẽ bị gỡ khỏi trang cá nhân và bảng tin Reels."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" className="rounded-full" onClick={() => setConfirmDeleteReelId(null)}>
            Hủy
          </Button>
          <Button
            variant="danger"
            size="sm"
            className="rounded-full"
            loading={deleteReel.isPending}
            onClick={() => confirmDeleteReelId && deleteReel.mutate(confirmDeleteReelId)}
          >
            Xóa video
          </Button>
        </div>
      </Modal>
    </div>
  );
}
