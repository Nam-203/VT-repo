'use client';

import {
  Archive,
  BellOff,
  History,
  MessageSquarePlus,
  Pin,
  Search,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Avatar, Badge, Button } from '@/components/ui';
import type { ConversationItem } from '@/services/social.service';
import type {
  RealtimeConnectionStatus,
  UserPresenceState,
} from '@/store/slices/realtime.slice';
import { cn } from '@/lib/cn';

interface ConversationSidebarProps {
  className?: string;
  connectionStatus: RealtimeConnectionStatus;
  conversations: ConversationItem[];
  onlineUsers: Record<string, UserPresenceState>;
  selectedId: string | null;
  search: string;
  onSearchChange: (val: string) => void;
  showArchived: boolean;
  onToggleArchived: () => void;
  onSelect: (id: string) => void;
  onOpenHistory: () => void;
  onOpenNew: () => void;
}

export function ConversationSidebar({
  className,
  connectionStatus,
  conversations,
  onlineUsers,
  selectedId,
  search,
  onSearchChange,
  showArchived,
  onToggleArchived,
  onSelect,
  onOpenHistory,
  onOpenNew,
}: ConversationSidebarProps) {
  return (
    <aside className={cn('flex flex-col border-b border-[var(--border-subtle)] md:border-b-0 md:border-r', className)}>
      <div className="space-y-3 border-b border-[var(--border-subtle)] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold">Tin nhắn</h1>
            <Badge
              variant={connectionStatus === 'connected' ? 'success' : 'default'}
              className="gap-1 px-2 py-0.5 text-[10px]"
            >
              {connectionStatus === 'connected' ? (
                <>
                  <Wifi className="h-3 w-3" /> Trực tuyến
                </>
              ) : connectionStatus === 'reconnecting' ? (
                'Đang nối...'
              ) : (
                <>
                  <WifiOff className="h-3 w-3" /> Chờ
                </>
              )}
            </Badge>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant={showArchived ? 'secondary' : 'ghost'}
              onClick={onToggleArchived}
              aria-label={showArchived ? 'Xem hội thoại chính' : 'Xem hội thoại đã lưu trữ'}
              title={showArchived ? 'Xem hội thoại chính' : 'Xem đã lưu trữ'}
            >
              <Archive className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={onOpenHistory}
              aria-label="Lịch sử cuộc gọi"
              title="Lịch sử cuộc gọi"
            >
              <History className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={onOpenNew}
              aria-label="Cuộc trò chuyện mới"
              title="Cuộc trò chuyện mới"
            >
              <MessageSquarePlus className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            id="conversation-search-input"
            name="conversationSearch"
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm cuộc trò chuyện..."
            className="h-9 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] pl-9 pr-3 text-xs focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        {conversations.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--text-muted)]">
            Chưa có cuộc trò chuyện nào. Bấm biểu tượng góc trên để bắt đầu!
          </div>
        ) : (
          conversations.map((conv) => {
            const live = conv.peerUserId ? onlineUsers[conv.peerUserId] : undefined;
            const isOnline = live ? live.isOnline : Boolean(conv.peerIsOnline);
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelect(conv.id)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition-colors cursor-pointer',
                  selectedId === conv.id
                    ? 'bg-[var(--accent-primary-soft)]'
                    : 'hover:bg-[var(--bg-surface-muted)]'
                )}
              >
                <div className="relative shrink-0">
                  <Avatar src={conv.peerAvatarUrl} name={conv.title ?? 'C'} size="md" />
                  {isOnline && (
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[var(--success)] ring-2 ring-[var(--bg-surface)]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">
                      {conv.title ?? 'Trò chuyện'}
                    </span>
                    {conv.isPinned && <Pin className="h-3 w-3 text-[var(--accent-primary)]" />}
                    {conv.isMuted && <BellOff className="h-3 w-3 text-[var(--text-muted)]" />}
                  </div>
                  <div className="truncate text-xs text-[var(--text-muted)]">
                    {conv.lastMessagePreview ?? 'Bắt đầu cuộc trò chuyện'}
                  </div>
                </div>
                {Boolean(conv.unreadCount) && (
                  <span className="rounded-full bg-[var(--accent-primary)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {conv.unreadCount}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
