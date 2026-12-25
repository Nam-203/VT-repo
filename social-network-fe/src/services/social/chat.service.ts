import { apiRequest } from '@/lib/http/axios-client';
import {
  unwrapList,
  type CallHistoryItem,
  type CallTokenResponse,
  type ConversationItem,
  type MessageItem,
} from './types';

export const chatService = {
  getConversations: async () =>
    unwrapList(
      (await apiRequest<ConversationItem[] | { items: ConversationItem[] }>('/conversations')).data
    ),

  createConversation: (payload: {
    type: 'DIRECT' | 'GROUP';
    title?: string;
    participantUsernames: string[];
  }) => apiRequest<ConversationItem>('/conversations', { method: 'POST', data: payload }),

  updateConversationPreferences: (
    conversationId: string,
    payload: { isPinned?: boolean; isMuted?: boolean; isArchived?: boolean }
  ) =>
    apiRequest(`/conversations/${encodeURIComponent(conversationId)}/preferences`, {
      method: 'PATCH',
      data: payload,
    }),

  deleteConversation: (conversationId: string) =>
    apiRequest(`/conversations/${encodeURIComponent(conversationId)}`, {
      method: 'DELETE',
    }),

  getMessages: async (conversationId: string, q?: string) => {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return unwrapList(
      (
        await apiRequest<MessageItem[] | { items: MessageItem[] }>(
          `/conversations/${conversationId}/messages${qs}`
        )
      ).data
    );
  },

  sendMessage: (
    conversationId: string,
    content: string,
    options?: {
      replyToMessageId?: string;
      clientMessageId?: string;
      attachments?: Array<{ url: string; type: 'IMAGE' | 'VIDEO' | 'FILE'; mimeType?: string }>;
    }
  ) =>
    apiRequest<MessageItem>(`/conversations/${conversationId}/messages`, {
      method: 'POST',
      data: {
        clientMessageId: options?.clientMessageId ?? crypto.randomUUID(),
        type: options?.attachments?.length ? 'MEDIA' : 'TEXT',
        content,
        attachments: options?.attachments,
        replyToMessageId: options?.replyToMessageId,
      },
    }),

  editMessage: (messageId: string, content: string) =>
    apiRequest(`/messages/${encodeURIComponent(messageId)}`, {
      method: 'PATCH',
      data: { content },
    }),

  deleteMessage: (messageId: string, mode: 'for-me' | 'recall' = 'recall') =>
    apiRequest(`/messages/${encodeURIComponent(messageId)}?mode=${mode}`, {
      method: 'DELETE',
    }),

  reactMessage: (messageId: string, emoji: string) =>
    apiRequest(`/messages/${encodeURIComponent(messageId)}/reactions`, {
      method: 'POST',
      data: { emoji },
    }),

  markMessageRead: (messageId: string) =>
    apiRequest(`/messages/${encodeURIComponent(messageId)}/read`, {
      method: 'POST',
    }),

  startCall: (conversationId: string, callType: 'AUDIO' | 'VIDEO') =>
    apiRequest<{ id: string; roomName?: string }>('/calls', {
      method: 'POST',
      data: { conversationId, callType },
    }),

  acceptCall: (callId: string) =>
    apiRequest<Partial<CallTokenResponse>>(`/calls/${callId}/accept`, { method: 'POST' }),

  rejectCall: (callId: string) =>
    apiRequest(`/calls/${callId}/reject`, { method: 'POST' }),

  endCall: (callId: string) =>
    apiRequest(`/calls/${callId}/end`, { method: 'POST' }),

  getCallToken: (callId: string) =>
    apiRequest<CallTokenResponse>(`/calls/${callId}/token`, { method: 'POST' }),

  getCallHistory: async () =>
    unwrapList(
      (await apiRequest<CallHistoryItem[] | { items: CallHistoryItem[] }>('/calls/history')).data
    ),
};
