'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  connectRealtimeSocket,
  disconnectRealtimeSocket,
} from '@/lib/realtime/socket-client';
import {
  appendMessageToCache,
  patchConversationInCache,
  patchMessageInCache,
} from '@/lib/realtime/realtime-cache';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearAuth } from '@/store/slices/auth.slice';
import { acceptCall, endCall, receiveIncoming } from '@/store/slices/call.slice';
import {
  incrementUnreadMessages,
  incrementUnreadNotifications,
  resetRealtime,
  setConnectionStatus,
  setTypingUser,
  setUnreadMessagesCount,
  setUnreadNotificationsCount,
  setUserPresence,
} from '@/store/slices/realtime.slice';
import { useToast } from '@/hooks/useToast';
import { formatCallEndReason } from '@/lib/realtime/call-labels';
import { socialService, type ConversationItem, type MessageItem } from '@/services/social.service';

/**
 * Global Socket.IO lifecycle provider for Notifications, Direct/Group Messaging,
 * Typing, Online Presence, Call Signaling, and forced session revocation.
 *
 * Patches TanStack Query caches in place on realtime events to avoid HTTP refetch storms.
 */
export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const router = useRouter();
  const toast = useToast();
  const user = useAppSelector((s) => s.auth.user);

  const userId = user?.id ?? user?.userId ?? null;
  const shouldConnect = Boolean(userId && userId !== 'ui-review-user');

  React.useEffect(() => {
    if (!shouldConnect) {
      disconnectRealtimeSocket();
      dispatch(resetRealtime());
      return;
    }

    dispatch(setConnectionStatus('connecting'));
    const socket = connectRealtimeSocket();
    if (!socket) return;

    const handleConnect = () => {
      dispatch(setConnectionStatus('connected'));
      socialService
        .getUnreadNotificationCount()
        .then((count) => dispatch(setUnreadNotificationsCount(count)))
        .catch(() => undefined);
      socialService
        .getConversations()
        .then((list) => {
          const total = list.reduce((sum, c) => sum + (c.unreadCount ?? 0), 0);
          dispatch(setUnreadMessagesCount(total));
        })
        .catch(() => undefined);
    };

    const handleDisconnect = () => dispatch(setConnectionStatus('disconnected'));
    const handleReconnectAttempt = () => dispatch(setConnectionStatus('reconnecting'));

    const handleNotificationNew = (payload: {
      notification: { preview?: string; actorName?: string };
      unreadCount?: number;
    }) => {
      if (typeof payload.unreadCount === 'number') {
        dispatch(setUnreadNotificationsCount(payload.unreadCount));
      } else {
        dispatch(incrementUnreadNotifications());
      }
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.info(
        payload.notification.actorName ?? 'Thông báo mới',
        payload.notification.preview
      );
    };

    const handleMessageNew = (payload: {
      conversationId?: string;
      message: MessageItem;
    }) => {
      if (payload.conversationId && payload.message) {
        appendMessageToCache(queryClient, payload.conversationId, payload.message);
      }
    };

    const handleMessageUpdated = (payload: {
      conversationId?: string;
      messageId: string;
      content?: string;
      editedAt?: string;
      reactions?: Array<{ emoji: string; count: number; reacted?: boolean }>;
    }) => patchMessageInCache(queryClient, payload);

    const handleMessageDeleted = (payload: {
      conversationId?: string;
      messageId: string;
      mode: 'for-me' | 'recall';
      recalledAt?: string;
    }) => {
      if (payload.mode === 'recall') {
        patchMessageInCache(queryClient, {
          conversationId: payload.conversationId,
          messageId: payload.messageId,
          recalledAt: payload.recalledAt ?? new Date().toISOString(),
        });
      }
    };

    const handleMessageDelivered = (payload: {
      conversationId: string;
      messageId: string;
    }) => {
      patchMessageInCache(queryClient, {
        conversationId: payload.conversationId,
        messageId: payload.messageId,
        status: 'delivered',
      });
    };

    const handleMessageRead = () => {
      // Read receipts are lightweight; avoid triggering REST refetches on every read event
    };

    const handleConversationUpdated = (payload: {
      conversationId: string;
      lastMessagePreview?: string;
      lastMessageAt?: string;
      senderId?: string;
      senderName?: string;
      unreadCount?: number;
      isMuted?: boolean;
    }) => {
      const existed = patchConversationInCache(queryClient, payload);
      const cached = queryClient.getQueryData<ConversationItem[]>(['conversations']);
      if (existed && cached) {
        const total = cached.reduce((sum, c) => sum + (c.unreadCount ?? 0), 0);
        dispatch(setUnreadMessagesCount(total));
      } else {
        queryClient.invalidateQueries({ queryKey: ['conversations'] });
        if (payload.senderId && payload.senderId !== userId) {
          dispatch(incrementUnreadMessages());
        }
      }
      if (
        payload.senderId &&
        payload.senderId !== userId &&
        !payload.isMuted &&
        typeof window !== 'undefined' &&
        !window.location.pathname.startsWith('/messages')
      ) {
        toast.info(
          payload.senderName ? `Tin nhắn từ ${payload.senderName}` : 'Tin nhắn mới',
          payload.lastMessagePreview ?? 'Bạn có tin nhắn mới'
        );
      }
    };

    const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
    let lastEndedCallId: string | null = null;

    const handleTypingUpdate = (payload: {
      conversationId: string;
      userId: string;
      isTyping: boolean;
    }) => {
      if (payload.userId === userId) return;
      const key = `${payload.conversationId}:${payload.userId}`;
      const existingTimer = typingTimers.get(key);
      if (existingTimer) {
        clearTimeout(existingTimer);
        typingTimers.delete(key);
      }
      dispatch(setTypingUser(payload));
      if (payload.isTyping) {
        typingTimers.set(
          key,
          setTimeout(() => {
            typingTimers.delete(key);
            dispatch(setTypingUser({ ...payload, isTyping: false }));
          }, 6000)
        );
      }
    };

    const handleUserPresence = (payload: {
      userId: string;
      isOnline: boolean;
      lastSeenAt?: string;
    }) => dispatch(setUserPresence(payload));

    const handleCallIncoming = (payload: {
      callId: string;
      conversationId: string;
      callType: 'AUDIO' | 'VIDEO';
      caller: { displayName: string };
    }) => {
      dispatch(
        receiveIncoming({
          callId: payload.callId,
          conversationId: payload.conversationId,
          callType: payload.callType,
          remoteName: payload.caller.displayName,
        })
      );
    };

    const handleCallAccepted = (payload: { roomName?: string }) =>
      dispatch(acceptCall({ roomName: payload.roomName }));

    const handleCallEnded = (payload: { callId?: string; reason?: string }) => {
      if (payload.callId && payload.callId === lastEndedCallId) return;
      if (payload.callId) lastEndedCallId = payload.callId;
      dispatch(endCall());
      toast.info('Cuộc gọi đã kết thúc', formatCallEndReason(payload.reason));
    };

    const handleCallRejected = () => {
      dispatch(endCall());
      toast.info('Cuộc gọi đã bị từ chối');
    };

    const handleSessionRevoked = (payload: {
      reason: 'BANNED' | 'SUSPENDED' | 'LOGOUT_ALL';
    }) => {
      disconnectRealtimeSocket();
      dispatch(resetRealtime());
      dispatch(clearAuth());
      queryClient.clear();
      toast.error(
        'Phiên đăng nhập đã kết thúc',
        payload.reason === 'BANNED'
          ? 'Tài khoản của bạn đã bị khóa.'
          : payload.reason === 'SUSPENDED'
            ? 'Tài khoản của bạn đang bị tạm ngưng.'
            : 'Bạn đã đăng xuất trên tất cả thiết bị.'
      );
      router.push('/login');
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.io.on('reconnect_attempt', handleReconnectAttempt);
    socket.on('notification:new', handleNotificationNew);
    socket.on('message:new', handleMessageNew);
    socket.on('message:updated', handleMessageUpdated);
    socket.on('message:deleted', handleMessageDeleted);
    socket.on('message:delivered', handleMessageDelivered);
    socket.on('message:read', handleMessageRead);
    socket.on('conversation:updated', handleConversationUpdated);
    socket.on('typing:update', handleTypingUpdate);
    socket.on('user:presence', handleUserPresence);
    socket.on('call:incoming', handleCallIncoming);
    socket.on('call:accepted', handleCallAccepted);
    socket.on('call:rejected', handleCallRejected);
    socket.on('call:ended', handleCallEnded);
    socket.on('session:revoked', handleSessionRevoked);

    return () => {
      typingTimers.forEach((t) => clearTimeout(t));
      typingTimers.clear();
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.off('notification:new', handleNotificationNew);
      socket.off('message:new', handleMessageNew);
      socket.off('message:updated', handleMessageUpdated);
      socket.off('message:deleted', handleMessageDeleted);
      socket.off('message:delivered', handleMessageDelivered);
      socket.off('message:read', handleMessageRead);
      socket.off('conversation:updated', handleConversationUpdated);
      socket.off('typing:update', handleTypingUpdate);
      socket.off('user:presence', handleUserPresence);
      socket.off('call:incoming', handleCallIncoming);
      socket.off('call:accepted', handleCallAccepted);
      socket.off('call:rejected', handleCallRejected);
      socket.off('call:ended', handleCallEnded);
      socket.off('session:revoked', handleSessionRevoked);
      disconnectRealtimeSocket();
    };
  }, [shouldConnect, userId, dispatch, queryClient, router, toast]);

  return <>{children}</>;
}
