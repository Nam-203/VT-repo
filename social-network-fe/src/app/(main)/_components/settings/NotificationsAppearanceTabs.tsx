'use client';

import * as React from 'react';
import { Bell, Palette } from 'lucide-react';
import { Button, Card, Switch, ThemeToggle } from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import type { NotificationPreferences } from '@/services/social.service';

const NOTI_LABELS: Array<{ key: keyof NotificationPreferences; label: string; desc: string }> = [
  { key: 'like', label: 'Lượt thích', desc: 'Khi có người thích bài viết của bạn' },
  { key: 'reply', label: 'Bình luận & trả lời', desc: 'Khi có người trả lời bài viết hoặc thread' },
  { key: 'repost', label: 'Đăng lại & trích dẫn', desc: 'Khi có người repost hoặc quote' },
  { key: 'follow', label: 'Theo dõi mới', desc: 'Khi có người theo dõi hoặc gửi yêu cầu' },
  { key: 'mention', label: 'Đề cập (@mention)', desc: 'Khi có người nhắc tên bạn' },
  { key: 'message', label: 'Tin nhắn trực tiếp', desc: 'Khi nhận tin nhắn mới trong DM/nhóm' },
  { key: 'call', label: 'Cuộc gọi đến', desc: 'Thông báo cuộc gọi thoại hoặc video' },
];

export function AppearanceSettingsTab() {
  return (
    <Card className="space-y-4 rounded-2xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Palette className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="text-sm font-bold">Chế độ Sáng / Tối</h2>
            <p className="text-xs text-[var(--text-secondary)]">Tự động lưu trên trình duyệt của bạn</p>
          </div>
        </div>
        <ThemeToggle />
      </div>
      <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
        <div>
          <h2 className="text-sm font-bold">Ngôn ngữ hiển thị</h2>
          <p className="text-xs text-[var(--text-secondary)]">Mặc định: Tiếng Việt</p>
        </div>
        <span className="rounded-full bg-[var(--bg-surface-muted)] px-3 py-1 text-xs font-medium">
          Tiếng Việt (VI)
        </span>
      </div>
    </Card>
  );
}

export function NotificationsSettingsTab({
  prefs,
  onToggle,
}: {
  prefs: NotificationPreferences;
  onToggle: (patch: Partial<NotificationPreferences>) => void;
}) {
  const toast = useToast();
  const [pushStatus, setPushStatus] = React.useState<string>('');

  const handleEnablePush = async () => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('Notification' in window)) {
      toast.info('Trình duyệt hiện tại không hỗ trợ Web Push');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setPushStatus('Bạn đã từ chối quyền thông báo.');
        return;
      }
      await navigator.serviceWorker.register('/sw.js');
      setPushStatus('Đã đăng ký Service Worker thông báo đẩy (PWA).');
      toast.success('Đã kích hoạt thông báo đẩy PWA');
    } catch {
      toast.error('Chưa thể kích hoạt thông báo đẩy');
    }
  };

  return (
    <Card className="space-y-4 rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Bell className="h-4 w-4 text-[var(--accent-primary)]" /> Tùy chọn thông báo realtime
        </div>
        <Button size="sm" variant="outline" onClick={() => void handleEnablePush()} className="rounded-full">
          Bật thông báo đẩy (PWA)
        </Button>
      </div>
      {pushStatus && <p className="text-xs text-[var(--success)]">{pushStatus}</p>}
      <div className="divide-y divide-[var(--border-subtle)]">
        {NOTI_LABELS.map((item) => (
          <div key={item.key} className="py-3 first:pt-0 last:pb-0">
            <Switch
              checked={Boolean(prefs[item.key])}
              onChange={(checked) => onToggle({ [item.key]: checked })}
              label={item.label}
              description={item.desc}
            />
          </div>
        ))}
      </div>
    </Card>
  );
}
