import type { MessageItem, NotificationItem } from '@/services/social.service';

export interface SocketAck {
  ok: boolean;
  errorCode?: string;
  message?: string;
  messageId?: string;
  sentAt?: string;
  editedAt?: string;
}

export interface ConversationJoinPayload {
  conversationId: string;
}

export interface MessageSendPayload {
  conversationId: string;
  clientMessageId: string;
  type: 'TEXT' | 'MEDIA';
  content?: string;
  attachmentMediaIds?: string[];
  attachments?: Array<{ url: string; type: 'IMAGE' | 'VIDEO' | 'FILE'; mimeType?: string }>;
  replyToMessageId?: string;
}

export interface MessageEditPayload {
  messageId: string;
  content: string;
}

export interface MessageDeletePayload {
  messageId: string;
  mode: 'for-me' | 'recall';
}

export interface MessageReadPayload {
  conversationId: string;
  messageId: string;
}

export interface MessageReactionPayload {
  messageId: string;
  emoji: string;
  action: 'ADD' | 'REMOVE';
}

export interface TypingPayload {
  conversationId: string;
}

export interface ClientToServerEvents {
  'conversation:join': (
    payload: ConversationJoinPayload,
    ack?: (res: SocketAck) => void
  ) => void;
  'conversation:leave': (payload: ConversationJoinPayload) => void;
  'message:send': (
    payload: MessageSendPayload,
    ack?: (res: SocketAck) => void
  ) => void;
  'message:edit': (
    payload: MessageEditPayload,
    ack?: (res: SocketAck) => void
  ) => void;
  'message:delete': (
    payload: MessageDeletePayload,
    ack?: (res: SocketAck) => void
  ) => void;
  'message:read': (
    payload: MessageReadPayload,
    ack?: (res: SocketAck) => void
  ) => void;
  'message:reaction': (
    payload: MessageReactionPayload,
    ack?: (res: SocketAck) => void
  ) => void;
  'typing:start': (payload: TypingPayload) => void;
  'typing:stop': (payload: TypingPayload) => void;
}

export interface ServerToClientEvents {
  'message:new': (payload: { conversationId?: string; message: MessageItem }) => void;
  'message:updated': (payload: {
    conversationId?: string;
    messageId: string;
    content?: string;
    editedAt?: string;
    reactions?: Array<{ emoji: string; count: number; reacted?: boolean }>;
  }) => void;
  'message:deleted': (payload: {
    conversationId?: string;
    messageId: string;
    mode: 'for-me' | 'recall';
    recalledAt?: string;
  }) => void;
  'message:delivered': (payload: {
    conversationId: string;
    clientMessageId: string;
    messageId: string;
    sentAt: string;
  }) => void;
  'message:read': (payload: {
    conversationId: string;
    userId: string;
    lastReadMessageId: string;
    readAt: string;
  }) => void;
  'typing:update': (payload: {
    conversationId: string;
    userId: string;
    isTyping: boolean;
  }) => void;
  'conversation:updated': (payload: {
    conversationId: string;
    lastMessagePreview?: string;
    lastMessageAt?: string;
    senderId?: string;
    senderName?: string;
    unreadCount?: number;
    isMuted?: boolean;
  }) => void;
  'user:presence': (payload: {
    userId: string;
    isOnline: boolean;
    lastSeenAt?: string;
  }) => void;
  'notification:new': (payload: {
    notification: NotificationItem;
    unreadCount?: number;
  }) => void;
  'call:incoming': (payload: {
    callId: string;
    conversationId: string;
    callType: 'AUDIO' | 'VIDEO';
    caller: { userId: string; displayName: string; avatarUrl?: string | null };
    expiresAt: string;
  }) => void;
  'call:accepted': (payload: {
    callId: string;
    acceptedBy: string;
    roomName?: string;
  }) => void;
  'call:rejected': (payload: { callId: string; rejectedBy: string }) => void;
  'call:ended': (payload: {
    callId: string;
    reason?: string;
    durationSeconds?: number;
  }) => void;
  'session:revoked': (payload: {
    reason: 'BANNED' | 'SUSPENDED' | 'LOGOUT_ALL';
  }) => void;
}
