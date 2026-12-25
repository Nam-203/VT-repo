'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAppDispatch } from '@/store/hooks';
import { startOutgoing } from '@/store/slices/call.slice';
import { getRealtimeSocket } from '@/lib/realtime/socket-client';
import { socialService, type ConversationItem, type MessageItem } from '@/services/social.service';
import type { CreateConversationValues } from '@/lib/validations/social.schema';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';

interface UseMessageActionsOptions {
  selectedId: string | null;
  activeConv: ConversationItem | null;
  messages: MessageItem[];
  onConversationCreated: (id: string) => void;
  onConversationDeleted: () => void;
  onClearReactionTarget: () => void;
  onCloseConvMenu: () => void;
}

export function useMessageActions({
  selectedId,
  activeConv,
  messages,
  onConversationCreated,
  onConversationDeleted,
  onClearReactionTarget,
  onCloseConvMenu,
}: UseMessageActionsOptions) {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const qc = useQueryClient();
  const lastTypingEmitRef = React.useRef(0);
  const typingStopTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (typingStopTimerRef.current) {
        clearTimeout(typingStopTimerRef.current);
        typingStopTimerRef.current = null;
      }
    };
  }, [selectedId]);

  const createConversation = useMutation({
    mutationFn: (values: CreateConversationValues) =>
      socialService.createConversation({
        type: values.title?.trim() ? 'GROUP' : 'DIRECT',
        title: values.title?.trim() || undefined,
        participantUsernames: values.participantUsernames
          .split(',')
          .map((s) => s.trim().replace(/^@/, ''))
          .filter(Boolean),
      }),
    onSuccess: (res) => {
      if (res.data?.id) onConversationCreated(res.data.id);
      qc.invalidateQueries({ queryKey: ['conversations'] });
      toast.success('Đã tạo cuộc trò chuyện');
    },
    onError: (err) =>
      toast.error(
        'Chưa thể tạo cuộc trò chuyện',
        err instanceof ApiError ? err.message : 'Vui lòng kiểm tra username người nhận.'
      ),
  });

  const triggerCall = async (callType: 'AUDIO' | 'VIDEO') => {
    if (!activeConv) return;
    try {
      const res = await socialService.startCall(activeConv.id, callType);
      const callId = res.data?.id;
      if (!callId) {
        toast.error('Không thể bắt đầu cuộc gọi', 'Máy chủ chưa trả về mã cuộc gọi.');
        return;
      }
      dispatch(
        startOutgoing({
          callId,
          conversationId: activeConv.id,
          callType,
          remoteName: activeConv.title ?? 'Người dùng',
        })
      );
    } catch (err) {
      toast.error(
        'Không thể bắt đầu cuộc gọi',
        err instanceof ApiError
          ? err.message
          : 'Vui lòng kiểm tra kết nối LiveKit và thử lại.'
      );
    }
  };

  const emitTypingSignal = (hasText: boolean) => {
    if (!selectedId) return;
    const socket = getRealtimeSocket();
    if (!socket?.connected) return;
    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    const now = Date.now();
    if (hasText) {
      if (now - lastTypingEmitRef.current > 2000) {
        lastTypingEmitRef.current = now;
        socket.emit('typing:start', { conversationId: selectedId });
      }
      typingStopTimerRef.current = setTimeout(() => {
        socket.emit('typing:stop', { conversationId: selectedId });
        typingStopTimerRef.current = null;
      }, 3000);
    } else {
      socket.emit('typing:stop', { conversationId: selectedId });
    }
  };

  const handleReaction = async (messageId: string, emoji: string) => {
    onClearReactionTarget();
    const target = messages.find((m) => m.id === messageId);
    const alreadyReacted = Boolean(target?.reactions?.find((r) => r.emoji === emoji)?.reacted);
    const action: 'ADD' | 'REMOVE' = alreadyReacted ? 'REMOVE' : 'ADD';
    const socket = getRealtimeSocket();
    try {
      if (socket?.connected) {
        socket.emit('message:reaction', { messageId, emoji, action });
      } else {
        await socialService.reactMessage(messageId, emoji);
        qc.invalidateQueries({ queryKey: ['messages', selectedId] });
      }
    } catch {
      toast.error('Chưa thể thả cảm xúc');
    }
  };

  const handleDeleteMessage = async (messageId: string, mode: 'for-me' | 'recall') => {
    const socket = getRealtimeSocket();
    try {
      if (socket?.connected) {
        socket.emit('message:delete', { messageId, mode });
      } else {
        await socialService.deleteMessage(messageId, mode);
        qc.invalidateQueries({ queryKey: ['messages', selectedId] });
      }
      toast.info(mode === 'recall' ? 'Đã thu hồi tin nhắn' : 'Đã xóa ở phía bạn');
    } catch {
      toast.error('Chưa thể xóa tin nhắn');
    }
  };

  const handleConvPref = async (patch: {
    isPinned?: boolean;
    isMuted?: boolean;
    isArchived?: boolean;
  }) => {
    if (!activeConv) return;
    onCloseConvMenu();
    try {
      await socialService.updateConversationPreferences(activeConv.id, patch);
      qc.invalidateQueries({ queryKey: ['conversations'] });
      toast.success('Đã cập nhật cuộc trò chuyện');
    } catch {
      toast.error('Chưa thể cập nhật tùy chọn');
    }
  };

  const deleteConversation = useMutation({
    mutationFn: (conversationId: string) => socialService.deleteConversation(conversationId),
    onSuccess: (_res, conversationId) => {
      const socket = getRealtimeSocket();
      if (socket?.connected) {
        socket.emit('conversation:leave', { conversationId });
      }
      qc.removeQueries({ queryKey: ['messages', conversationId] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
      onConversationDeleted();
      toast.success(
        activeConv?.type === 'GROUP' ? 'Đã rời nhóm trò chuyện' : 'Đã xóa cuộc trò chuyện'
      );
    },
    onError: (err) =>
      toast.error(
        'Chưa thể xóa cuộc trò chuyện',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.'
      ),
  });

  return {
    createConversation,
    deleteConversation,
    triggerCall,
    emitTypingSignal,
    handleReaction,
    handleDeleteMessage,
    handleConvPref,
  };
}
