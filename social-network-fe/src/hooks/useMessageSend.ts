'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getRealtimeSocket } from '@/lib/realtime/socket-client';
import { appendMessageToCache, patchConversationInCache } from '@/lib/realtime/realtime-cache';
import { socialService, type MessageItem } from '@/services/social.service';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';

interface UseMessageSendOptions {
  selectedId: string | null;
  currentUserId: string;
  draft: string;
  setDraft: (v: string) => void;
  replyTo: MessageItem | null;
  setReplyTo: (m: MessageItem | null) => void;
  editingMsg: MessageItem | null;
  setEditingMsg: (m: MessageItem | null) => void;
}

export function useMessageSend({
  selectedId,
  currentUserId,
  draft,
  setDraft,
  replyTo,
  setReplyTo,
  editingMsg,
  setEditingMsg,
}: UseMessageSendOptions) {
  const toast = useToast();
  const qc = useQueryClient();
  const [sending, setSending] = React.useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !selectedId || sending) return;
    setSending(true);
    const socket = getRealtimeSocket();
    try {
      if (editingMsg) {
        if (socket?.connected) {
          socket.emit('message:edit', { messageId: editingMsg.id, content });
        } else {
          await socialService.editMessage(editingMsg.id, content);
        }
        setEditingMsg(null);
        setDraft('');
        return;
      }

      const clientMessageId = crypto.randomUUID();
      if (socket?.connected) {
        await new Promise<void>((resolve, reject) => {
          socket.emit(
            'message:send',
            { conversationId: selectedId, clientMessageId, type: 'TEXT', content, replyToMessageId: replyTo?.id },
            (ack) => {
              if (ack.ok && ack.messageId) {
                appendMessageToCache(qc, selectedId, {
                  id: ack.messageId,
                  clientMessageId,
                  senderId: currentUserId,
                  content,
                  createdAt: ack.sentAt ?? new Date().toISOString(),
                  replyTo: replyTo ? { id: replyTo.id, content: replyTo.content } : null,
                  status: 'sent',
                });
                patchConversationInCache(qc, {
                  conversationId: selectedId,
                  lastMessagePreview: content.slice(0, 120),
                  lastMessageAt: ack.sentAt ?? new Date().toISOString(),
                });
                resolve();
              } else {
                reject(new Error(ack.message ?? 'Không thể gửi tin nhắn'));
              }
            }
          );
        });
        socket.emit('typing:stop', { conversationId: selectedId });
      } else {
        const res = await socialService.sendMessage(selectedId, content, {
          clientMessageId,
          replyToMessageId: replyTo?.id,
        });
        if (res.data) {
          appendMessageToCache(qc, selectedId, res.data);
          patchConversationInCache(qc, {
            conversationId: selectedId,
            lastMessagePreview: content.slice(0, 120),
            lastMessageAt: res.data.createdAt,
          });
        }
      }
      setDraft('');
      setReplyTo(null);
    } catch (err) {
      toast.error(
        'Không thể gửi tin nhắn',
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Vui lòng thử lại.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSendMedia = async (file: File) => {
    if (!selectedId || sending) return;
    setSending(true);
    try {
      const uploadRes = await socialService.uploadMedia(file, 'MESSAGE');
      const data = uploadRes.data;
      if (!data?.publicUrl) throw new Error('Không nhận được đường dẫn tệp');
      const attachment = { url: data.publicUrl, type: data.type, mimeType: data.mimeType };
      const clientMessageId = crypto.randomUUID();
      const socket = getRealtimeSocket();
      const preview = data.type === 'VIDEO' ? '[Video]' : '[Hình ảnh]';
      if (socket?.connected) {
        await new Promise<void>((resolve, reject) => {
          socket.emit(
            'message:send',
            { conversationId: selectedId, clientMessageId, type: 'MEDIA', content: '', attachments: [attachment] },
            (ack) => {
              if (ack.ok && ack.messageId) {
                appendMessageToCache(qc, selectedId, {
                  id: ack.messageId,
                  clientMessageId,
                  senderId: currentUserId,
                  content: '',
                  attachments: [attachment],
                  createdAt: ack.sentAt ?? new Date().toISOString(),
                  status: 'sent',
                });
                patchConversationInCache(qc, {
                  conversationId: selectedId,
                  lastMessagePreview: preview,
                  lastMessageAt: ack.sentAt ?? new Date().toISOString(),
                });
                resolve();
              } else {
                reject(new Error(ack.message ?? 'Gửi tệp thất bại'));
              }
            }
          );
        });
      } else {
        const res = await socialService.sendMessage(selectedId, '', {
          clientMessageId,
          attachments: [attachment],
        });
        if (res.data) appendMessageToCache(qc, selectedId, res.data);
      }
    } catch (err) {
      toast.error(
        'Gửi tệp thất bại',
        err instanceof ApiError ? err.message : 'Vui lòng kiểm tra định dạng ảnh/video.'
      );
    } finally {
      setSending(false);
    }
  };

  return { sending, handleSend, handleSendMedia };
}
