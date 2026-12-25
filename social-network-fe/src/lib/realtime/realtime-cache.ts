import type { QueryClient } from '@tanstack/react-query';
import type { ConversationItem, MessageItem } from '@/services/social.service';

export function appendMessageToCache(
  queryClient: QueryClient,
  conversationId: string,
  incoming: MessageItem
): void {
  queryClient.setQueryData<MessageItem[]>(
    ['messages', conversationId],
    (prev) => {
      const list = prev ?? [];
      const existsIdx = list.findIndex(
        (m) =>
          m.id === incoming.id ||
          (incoming.clientMessageId && m.clientMessageId === incoming.clientMessageId)
      );
      if (existsIdx >= 0) {
        const next = [...list];
        next[existsIdx] = { ...next[existsIdx], ...incoming };
        return next;
      }
      return [...list, incoming];
    }
  );
}

export function patchMessageInCache(
  queryClient: QueryClient,
  payload: {
    conversationId?: string;
    messageId: string;
    content?: string;
    editedAt?: string;
    reactions?: Array<{ emoji: string; count: number; reacted?: boolean }>;
    recalledAt?: string;
    status?: MessageItem['status'];
  }
): void {
  const updater = (prev: MessageItem[] | undefined) => {
    if (!prev) return prev;
    let changed = false;
    const next = prev.map((m) => {
      if (m.id !== payload.messageId) return m;
      changed = true;
      return {
        ...m,
        ...(payload.content !== undefined ? { content: payload.content } : {}),
        ...(payload.editedAt !== undefined ? { editedAt: payload.editedAt } : {}),
        ...(payload.reactions !== undefined ? { reactions: payload.reactions } : {}),
        ...(payload.recalledAt !== undefined
          ? { recalledAt: payload.recalledAt, content: '', status: 'deleted' as const }
          : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
      };
    });
    return changed ? next : prev;
  };

  if (payload.conversationId) {
    queryClient.setQueryData<MessageItem[]>(
      ['messages', payload.conversationId],
      updater
    );
  } else {
    queryClient.setQueriesData<MessageItem[]>({ queryKey: ['messages'] }, updater);
  }
}

export function patchConversationInCache(
  queryClient: QueryClient,
  payload: {
    conversationId: string;
    lastMessagePreview?: string;
    lastMessageAt?: string;
    unreadCount?: number;
  }
): boolean {
  let found = false;
  queryClient.setQueryData<ConversationItem[]>(['conversations'], (prev) => {
    if (!prev) return prev;
    const idx = prev.findIndex((c) => c.id === payload.conversationId);
    if (idx === -1) return prev;
    found = true;
    const updated: ConversationItem = {
      ...prev[idx],
      ...(payload.lastMessagePreview !== undefined
        ? { lastMessagePreview: payload.lastMessagePreview }
        : {}),
      ...(payload.lastMessageAt !== undefined
        ? { lastMessageAt: payload.lastMessageAt }
        : {}),
      ...(payload.unreadCount !== undefined
        ? { unreadCount: payload.unreadCount }
        : {}),
    };
    const rest = prev.filter((_, i) => i !== idx);
    return [updated, ...rest];
  });
  return found;
}
