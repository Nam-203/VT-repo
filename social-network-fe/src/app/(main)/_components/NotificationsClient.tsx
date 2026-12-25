'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Heart, MessageCircle, Repeat2, UserPlus } from 'lucide-react';
import { Avatar, Button, Card, EmptyState, Skeleton, Tabs } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useMarkAllNotificationsRead, useNotificationsQuery } from '@/hooks/queries/useSocialQueries';
import { socialService, type NotificationItem } from '@/services/social.service';
import { useAppDispatch } from '@/store/hooks';
import { setUnreadNotificationsCount } from '@/store/slices/realtime.slice';
import { useToast } from '@/hooks/useToast';

type NotiFilter = 'all' | 'mentions' | 'follows' | 'system';

const FILTERS = [
  { id: 'all' as const, label: 'Tất cả' },
  { id: 'mentions' as const, label: 'Đề cập' },
  { id: 'follows' as const, label: 'Theo dõi' },
  { id: 'system' as const, label: 'Hệ thống' },
];

function notiIcon(type: string) {
  switch (type) {
    case 'LIKE': return <Heart className="h-4 w-4 text-[var(--like-active)]" />;
    case 'REPOST':
    case 'QUOTE': return <Repeat2 className="h-4 w-4 text-[var(--repost-active)]" />;
    case 'FOLLOW':
    case 'FOLLOW_REQUEST': return <UserPlus className="h-4 w-4 text-[var(--accent-primary)]" />;
    case 'REPLY':
    case 'MENTION': return <MessageCircle className="h-4 w-4 text-[var(--accent-secondary)]" />;
    default: return <Bell className="h-4 w-4 text-[var(--text-muted)]" />;
  }
}

export function NotificationsClient() {
  const router = useRouter();
  const qc = useQueryClient();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [filter, setFilter] = React.useState<NotiFilter>('all');
  const { data: items = [], isLoading } = useNotificationsQuery(filter, isAuthenticated);
  const markAllRead = useMarkAllNotificationsRead();

  const handleOpenNotification = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        const res = await socialService.markNotificationRead(item.id);
        if (typeof res?.count === 'number') {
          dispatch(setUnreadNotificationsCount(res.count));
        }
        qc.invalidateQueries({ queryKey: ['notifications'] });
      } catch {
        // non-blocking
      }
    }
    if (item.type === 'FOLLOW' || item.type === 'FOLLOW_REQUEST') {
      router.push('/profile');
    } else if (item.entityId && ['LIKE', 'REPLY', 'REPOST', 'QUOTE', 'MENTION'].includes(item.type)) {
      router.push(`/post/${encodeURIComponent(item.entityId)}`);
    }
  };

  return (
    <div className="space-y-5">
      <Card className="space-y-4 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold tracking-tight">Thông báo</h1>
          {isAuthenticated && items.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              loading={markAllRead.isPending}
              onClick={() =>
                markAllRead.mutate(undefined, {
                  onSuccess: () => toast.success('Đã đánh dấu tất cả là đã đọc'),
                  onError: () => toast.error('Chưa thể cập nhật trạng thái thông báo'),
                })
              }
              className="rounded-full"
            >
              <CheckCheck className="h-4 w-4" /> Đánh dấu tất cả đã đọc
            </Button>
          )}
        </div>
        <Tabs options={FILTERS} value={filter} onChange={setFilter} layoutId="noti-tabs" />
      </Card>

      {authLoading || isLoading ? (
        <Card className="space-y-3 rounded-2xl">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
            </div>
          ))}
        </Card>
      ) : !isAuthenticated ? (
        <Card className="rounded-2xl p-6">
          <EmptyState icon={<Bell className="h-10 w-10 text-[var(--accent-primary)]" />} title="Đăng nhập để xem thông báo" description="Nhận cập nhật tức thì khi có người thích, bình luận, theo dõi hoặc nhắn tin cho bạn." action={<Link href="/login"><Button className="rounded-full">Đăng nhập</Button></Link>} />
        </Card>
      ) : items.length === 0 ? (
        <Card className="rounded-2xl p-6">
          <EmptyState icon={<Bell className="h-10 w-10 text-[var(--text-muted)]" />} title="Chưa có thông báo nào" description="Các tương tác mới nhất với bài viết và tài khoản của bạn sẽ hiển thị tại đây." />
        </Card>
      ) : (
        <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl p-0">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => void handleOpenNotification(item)}
              className="flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-[var(--bg-surface-muted)]/50 cursor-pointer"
            >
              <div className="relative">
                <Avatar src={item.actorAvatar} name={item.actorName ?? 'H'} size="md" />
                <span className="absolute -bottom-1 -right-1 rounded-full bg-[var(--bg-surface)] p-0.5 shadow-xs">{notiIcon(item.type)}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-relaxed">
                  {item.actorName && <strong>{item.actorName} </strong>}
                  <span className="text-[var(--text-secondary)]">{item.preview}</span>
                </p>
                <span className="text-xs text-[var(--text-muted)]">{new Date(item.createdAt).toLocaleString('vi-VN')}</span>
              </div>
              {!item.isRead && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--accent-primary)]" />}
            </button>
          ))}
        </Card>
      )}
    </div>
  );
}
