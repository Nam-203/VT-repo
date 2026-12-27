'use client';

import * as React from 'react';
import { Edit3, Reply, Trash2 } from 'lucide-react';
import type { MessageItem } from '@/services/social.service';
import { cn } from '@/lib/cn';
import { toVideoStreamUrl } from '@/lib/media';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥'] as const;

function isVideoAttachment(att: {
  url: string;
  type?: string;
  mimeType?: string;
}): boolean {
  return (
    att.type === 'VIDEO' ||
    Boolean(att.mimeType?.toLowerCase().startsWith('video/')) ||
    /\.(mp4|webm|mov|m4v|ogv)(?:\?|$)/i.test(att.url)
  );
}

interface MessageBubbleListProps {
  messages: MessageItem[];
  currentUserId: string;
  isSearching: boolean;
  isTyping?: boolean;
  reactionTargetId: string | null;
  onToggleReactionTarget: (id: string | null) => void;
  onReply: (msg: MessageItem) => void;
  onEdit: (msg: MessageItem) => void;
  onReaction: (messageId: string, emoji: string) => void;
  onRecall: (messageId: string) => void;
}

export function MessageBubbleList({
  messages,
  currentUserId,
  isSearching,
  isTyping,
  reactionTargetId,
  onToggleReactionTarget,
  onReply,
  onEdit,
  onReaction,
  onRecall,
}: MessageBubbleListProps) {
  const bottomRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, [messages.length, isTyping]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
          {isSearching ? 'Không tìm thấy tin nhắn phù hợp.' : 'Hãy gửi lời chào đầu tiên!'}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-3 overflow-y-auto p-4">
      {messages.map((msg) => {
        const mine = msg.senderId === currentUserId;
        return (
          <div
            key={msg.id}
            className={cn('group flex flex-col gap-1', mine ? 'items-end' : 'items-start')}
          >
            {msg.replyTo && (
              <div className="max-w-[70%] truncate rounded-lg border-l-2 border-[var(--accent-primary)] bg-[var(--bg-surface-muted)]/70 px-2.5 py-1 text-[11px] text-[var(--text-secondary)]">
                Trả lời: {msg.replyTo.content}
              </div>
            )}
            <div className={cn('flex items-center gap-1.5', mine ? 'flex-row-reverse' : 'flex-row')}>
              <div
                className={cn(
                  'max-w-[min(75vw,460px)] rounded-2xl px-3.5 py-2 text-sm',
                  msg.recalledAt
                    ? 'border border-dashed border-[var(--border-strong)] italic text-[var(--text-muted)]'
                    : mine
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                )}
              >
                {msg.recalledAt ? (
                  'Tin nhắn đã được thu hồi'
                ) : (
                  <div className="space-y-1.5">
                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="space-y-1.5">
                        {msg.attachments.map((att, idx) =>
                          isVideoAttachment(att) ? (
                            <video
                              key={`${msg.id}-att-${idx}`}
                              src={toVideoStreamUrl(att.url)}
                              controls
                              playsInline
                              controlsList="nodownload"
                              onContextMenu={(e) => e.preventDefault()}
                              preload="metadata"
                              onLoadedMetadata={() => bottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' })}
                              className="block max-h-60 w-full rounded-xl bg-black object-contain"
                            />
                          ) : (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              key={`${msg.id}-att-${idx}`}
                              src={att.url}
                              alt="Đính kèm"
                              className="max-h-64 rounded-xl object-cover"
                            />
                          )
                        )}
                      </div>
                    )}
                    {msg.content && (
                      <p>
                        {msg.content}
                        {msg.editedAt && (
                          <span className="ml-1.5 text-[10px] opacity-70">(đã sửa)</span>
                        )}
                      </p>
                    )}
                  </div>
                )}
              </div>
              {!msg.recalledAt && (
                <div className="hidden items-center gap-0.5 group-hover:flex">
                  <button
                    type="button"
                    onClick={() => onReply(msg)}
                    aria-label="Trả lời"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface-muted)] cursor-pointer"
                  >
                    <Reply className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onToggleReactionTarget(reactionTargetId === msg.id ? null : msg.id)
                    }
                    aria-label="Thả cảm xúc"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs hover:bg-[var(--bg-surface-muted)] cursor-pointer"
                  >
                    ☺
                  </button>
                  {mine && (
                    <>
                      <button
                        type="button"
                        onClick={() => onEdit(msg)}
                        aria-label="Sửa tin nhắn"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface-muted)] cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRecall(msg.id)}
                        aria-label="Thu hồi tin nhắn"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
            {reactionTargetId === msg.id && (
              <div className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 shadow-sm">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onReaction(msg.id, emoji)}
                    className="rounded-full px-1 text-sm hover:bg-[var(--bg-surface-muted)] cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
            {msg.reactions && msg.reactions.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {msg.reactions.map((r) => (
                  <span
                    key={r.emoji}
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px]"
                  >
                    {r.emoji} {r.count}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {isTyping && (
        <div className="flex items-start">
          <div className="inline-flex items-center gap-1 rounded-2xl bg-[var(--bg-surface-muted)] px-3.5 py-2.5">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-muted)] [animation-delay:-0.3s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-muted)] [animation-delay:-0.15s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-muted)]" />
          </div>
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  );
}
