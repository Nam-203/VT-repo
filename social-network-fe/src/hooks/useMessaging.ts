'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useZodForm } from '@/hooks/useZodForm';
import { useAuth } from '@/hooks/useAuth';
import { useConversationsQuery, useMessagesQuery } from '@/hooks/queries/useSocialQueries';
import { useMessageActions } from '@/hooks/useMessageActions';
import { useMessageSend } from '@/hooks/useMessageSend';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setUnreadMessagesCount } from '@/store/slices/realtime.slice';
import { getRealtimeSocket } from '@/lib/realtime/socket-client';
import { patchConversationInCache } from '@/lib/realtime/realtime-cache';
import { socialService, type MessageItem } from '@/services/social.service';
import { createConversationSchema } from '@/lib/validations/social.schema';

export function useMessaging() {
  const dispatch = useAppDispatch();
  const qc = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { connectionStatus, onlineUsers, typingByConversation } = useAppSelector(
    (s) => s.realtime
  );

  const currentUserId = user?.id ?? user?.userId ?? '';

  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState('');
  const [showArchived, setShowArchived] = React.useState(false);
  const [msgSearch, setMsgSearch] = React.useState('');
  const [draft, setDraft] = React.useState('');
  const [replyTo, setReplyTo] = React.useState<MessageItem | null>(null);
  const [editingMsg, setEditingMsg] = React.useState<MessageItem | null>(null);
  const [reactionTargetId, setReactionTargetId] = React.useState<string | null>(null);
  const [convMenuOpen, setConvMenuOpen] = React.useState(false);
  const [newModalOpen, setNewModalOpen] = React.useState(false);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const lastReadRef = React.useRef<string>('');

  const newConvForm = useZodForm({
    schema: createConversationSchema,
    defaultValues: { participantUsernames: '', title: '' },
  });

  const { data: conversations = [] } = useConversationsQuery(isAuthenticated);
  const activeConv = conversations.find((c) => c.id === selectedId) ?? null;
  const { data: messages = [] } = useMessagesQuery(selectedId, isAuthenticated);

  const { data: callHistory = [] } = useQuery({
    queryKey: ['calls', 'history'],
    enabled: historyOpen && isAuthenticated,
    queryFn: () => socialService.getCallHistory().catch(() => []),
  });

  const actions = useMessageActions({
    selectedId,
    activeConv,
    messages,
    onConversationCreated: (id) => {
      setNewModalOpen(false);
      newConvForm.reset();
      setSelectedId(id);
    },
    onConversationDeleted: () => setSelectedId(null),
    onClearReactionTarget: () => setReactionTargetId(null),
    onCloseConvMenu: () => setConvMenuOpen(false),
  });

  const { sending, handleSend, handleSendMedia } = useMessageSend({
    selectedId,
    currentUserId,
    draft,
    setDraft,
    replyTo,
    setReplyTo,
    editingMsg,
    setEditingMsg,
  });

  React.useEffect(() => {
    const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount ?? 0), 0);
    dispatch(setUnreadMessagesCount(totalUnread));
  }, [conversations, dispatch]);

  React.useEffect(() => {
    if (!selectedId || !isAuthenticated || currentUserId === 'ui-review-user') return;
    const socket = getRealtimeSocket();
    if (!socket?.connected) return;
    socket.emit('conversation:join', { conversationId: selectedId });
    return () => {
      socket.emit('conversation:leave', { conversationId: selectedId });
    };
  }, [selectedId, isAuthenticated, currentUserId, connectionStatus]);

  React.useEffect(() => {
    if (!selectedId || !isAuthenticated || messages.length === 0) return;
    const last = messages[messages.length - 1];
    if (!last || last.id === lastReadRef.current) return;
    if (last.senderId === currentUserId && (activeConv?.unreadCount ?? 0) === 0) return;
    lastReadRef.current = last.id;
    const socket = getRealtimeSocket();
    if (socket?.connected) {
      socket.emit('message:read', { conversationId: selectedId, messageId: last.id });
    } else {
      void socialService.markMessageRead(last.id).catch(() => undefined);
    }
    patchConversationInCache(qc, { conversationId: selectedId, unreadCount: 0 });
  }, [selectedId, isAuthenticated, messages, currentUserId, activeConv?.unreadCount, qc]);

  const emitTyping = (value: string) => {
    setDraft(value);
    actions.emitTypingSignal(Boolean(value.trim()));
  };

  const filteredConversations = conversations.filter((c) => {
    const matchesArchived = showArchived ? Boolean(c.isArchived) : !c.isArchived;
    const matchesSearch = (c.title ?? '').toLowerCase().includes(search.toLowerCase());
    return matchesArchived && matchesSearch;
  });

  const visibleMessages = msgSearch.trim()
    ? messages.filter((m) => m.content.toLowerCase().includes(msgSearch.trim().toLowerCase()))
    : messages;
  const typingUsers = selectedId ? typingByConversation[selectedId] ?? [] : [];
  const activeLivePresence = activeConv?.peerUserId
    ? onlineUsers[activeConv.peerUserId]
    : undefined;
  const activePeerOnline = activeLivePresence
    ? activeLivePresence.isOnline
    : Boolean(activeConv?.peerIsOnline);
  const activePeerLastSeenAt =
    activeLivePresence?.lastSeenAt ?? activeConv?.peerLastSeenAt ?? null;

  const selectConversation = (conversationId: string) => {
    setSelectedId(conversationId);
    setMsgSearch('');
    setReplyTo(null);
    setEditingMsg(null);
    lastReadRef.current = '';
  };

  return {
    isAuthenticated,
    authLoading,
    currentUserId,
    connectionStatus,
    onlineUsers,
    selectedId,
    selectConversation,
    activeConv,
    activePeerOnline,
    activePeerLastSeenAt,
    filteredConversations,
    visibleMessages,
    typingUsers,
    callHistory,
    search,
    setSearch,
    showArchived,
    setShowArchived,
    msgSearch,
    setMsgSearch,
    draft,
    setDraft,
    replyTo,
    setReplyTo,
    editingMsg,
    setEditingMsg,
    reactionTargetId,
    setReactionTargetId,
    convMenuOpen,
    setConvMenuOpen,
    newModalOpen,
    setNewModalOpen,
    historyOpen,
    setHistoryOpen,
    sending,
    newConvForm,
    emitTyping,
    handleSend,
    handleSendMedia,
    ...actions,
  };
}
