'use client';

import * as React from 'react';
import { Archive, ArrowLeft, BellOff, MoreVertical, Phone, Pin, Trash2, Video } from 'lucide-react';
import { Avatar, Button } from '@/components/ui';
import { formatLastSeen } from '@/lib/format-last-seen';
import { cn } from '@/lib/cn';
import type { ConversationItem } from '@/services/social.service';

interface ChatHeaderProps {
  conversation: ConversationItem;
  isPeerOnline: boolean;
  peerLastSeenAt?: string | null;
  isTyping: boolean;
  msgSearch: string;
  onMsgSearchChange: (val: string) => void;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCall: (type: 'AUDIO' | 'VIDEO') => void;
  onUpdatePref: (patch: {
    isPinned?: boolean;
    isMuted?: boolean;
    isArchived?: boolean;
  }) => void;
  onRequestDelete: () => void;
  onBack?: () => void;
}

export function ChatHeader({
  conversation,
  isPeerOnline,
  peerLastSeenAt,
  isTyping,
  msgSearch,
  onMsgSearchChange,
  menuOpen,
  onToggleMenu,
  onCall,
  onUpdatePref,
  onRequestDelete,
  onBack,
}: ChatHeaderProps) {
  const [, setTick] = React.useState(0);

  React.useEffect(() => {
    if (isPeerOnline || !peerLastSeenAt) return;
    const timer = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, [isPeerOnline, peerLastSeenAt]);

  const lastSeenLabel =
    !isPeerOnline && conversation.type === 'DIRECT'
      ? formatLastSeen(peerLastSeenAt)
      : null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
      <div className="flex items-center gap-2.5">
        {onBack && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Quay lại danh sách hội thoại"
            onClick={onBack}
            className="md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <div className="relative">
          <Avatar src={conversation.peerAvatarUrl} name={conversation.title ?? 'C'} size="sm" />
          {isPeerOnline && (
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[var(--success)] ring-2 ring-[var(--bg-surface)]" />
          )}
        </div>
        <div>
          <h2 className="text-sm font-bold leading-tight">
            {conversation.title ?? 'Trò chuyện'}
          </h2>
          <p
            className={cn(
              'text-[11px]',
              isTyping
                ? 'font-medium text-[var(--accent-primary)]'
                : isPeerOnline
                  ? 'font-medium text-[var(--success)]'
                  : 'text-[var(--text-muted)]'
            )}
          >
            {isTyping
              ? 'Đang nhập...'
              : isPeerOnline
                ? 'Đang hoạt động'
                : lastSeenLabel ??
                  (conversation.type === 'GROUP'
                    ? 'Nhóm trò chuyện'
                    : 'Tin nhắn trực tiếp')}
          </p>
        </div>
      </div>

      <div className="relative flex items-center gap-1">
        <input
          id="chat-message-search"
          name="msgSearch"
          type="search"
          value={msgSearch}
          onChange={(e) => onMsgSearchChange(e.target.value)}
          placeholder="Tìm tin..."
          className="hidden h-8 w-36 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs focus:border-[var(--accent-primary)] focus:outline-none sm:block"
        />
        <Button variant="ghost" size="icon" aria-label="Gọi thoại" onClick={() => onCall('AUDIO')}>
          <Phone className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Gọi video" onClick={() => onCall('VIDEO')}>
          <Video className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Tùy chọn hội thoại"
          onClick={onToggleMenu}
        >
          <MoreVertical className="h-4 w-4" />
        </Button>

        {menuOpen && (
          <div className="absolute right-0 top-10 z-20 w-max min-w-[196px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow-md)]">
            <button
              type="button"
              onClick={() => onUpdatePref({ isPinned: !conversation.isPinned })}
              className="flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs hover:bg-[var(--bg-surface-muted)] cursor-pointer"
            >
              <Pin className="h-3.5 w-3.5 shrink-0" /> {conversation.isPinned ? 'Bỏ ghim' : 'Ghim hội thoại'}
            </button>
            <button
              type="button"
              onClick={() => onUpdatePref({ isMuted: !conversation.isMuted })}
              className="flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs hover:bg-[var(--bg-surface-muted)] cursor-pointer"
            >
              <BellOff className="h-3.5 w-3.5 shrink-0" /> {conversation.isMuted ? 'Bật thông báo' : 'Tắt thông báo'}
            </button>
            <button
              type="button"
              onClick={() => onUpdatePref({ isArchived: !conversation.isArchived })}
              className="flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs hover:bg-[var(--bg-surface-muted)] cursor-pointer"
            >
              <Archive className="h-3.5 w-3.5 shrink-0" /> {conversation.isArchived ? 'Bỏ lưu trữ' : 'Lưu trữ'}
            </button>
            <button
              type="button"
              onClick={onRequestDelete}
              className="flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" /> {conversation.type === 'GROUP' ? 'Rời nhóm' : 'Xóa cuộc trò chuyện'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
