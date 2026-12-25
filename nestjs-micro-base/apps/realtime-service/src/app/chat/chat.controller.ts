import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AllRpcExceptionsFilter } from '@libs/common';
import { CHAT_PATTERNS } from '@libs/contracts';
import { RealtimeEmitterService } from '../gateway/realtime-emitter.service';
import { ConversationType } from './conversation.entities';
import { ChatService } from './chat.service';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly emitter: RealtimeEmitterService
  ) {}

  @MessagePattern(CHAT_PATTERNS.CONVERSATIONS_LIST)
  listConversations(@Payload() payload: { userId: string }) {
    return this.chatService.listConversations(payload.userId);
  }

  @MessagePattern(CHAT_PATTERNS.CONVERSATIONS_CREATE)
  createConversation(
    @Payload()
    payload: {
      creatorId: string;
      type: ConversationType;
      title?: string;
      participantUsernames?: string[];
      participantIds?: string[];
    }
  ) {
    return this.chatService.createConversation(payload);
  }

  @MessagePattern(CHAT_PATTERNS.CONVERSATIONS_PREFS)
  updatePreferences(
    @Payload()
    payload: {
      conversationId: string;
      userId: string;
      isPinned?: boolean;
      isMuted?: boolean;
      isArchived?: boolean;
    }
  ) {
    return this.chatService.updatePreferences(payload);
  }

  @MessagePattern(CHAT_PATTERNS.CONVERSATIONS_DELETE)
  deleteConversation(
    @Payload() payload: { conversationId: string; userId: string }
  ) {
    return this.chatService.deleteConversation(payload);
  }

  @MessagePattern(CHAT_PATTERNS.MESSAGES_LIST)
  listMessages(
    @Payload()
    payload: {
      conversationId: string;
      userId: string;
      q?: string;
      afterId?: string;
      limit?: number;
    }
  ) {
    return this.chatService.listMessages(payload);
  }

  @MessagePattern(CHAT_PATTERNS.MESSAGES_SEND)
  async sendMessage(
    @Payload()
    payload: {
      conversationId: string;
      senderId: string;
      clientMessageId: string;
      type?: 'TEXT' | 'MEDIA' | 'SYSTEM';
      content?: string;
      attachmentMediaIds?: string[];
      attachments?: Array<{ url: string; type?: 'IMAGE' | 'VIDEO' | 'FILE'; mimeType?: string }>;
      replyToMessageId?: string;
    }
  ) {
    const result = await this.chatService.sendMessage(payload);
    if (!result.duplicate) {
      this.emitter.emitToConversation(payload.conversationId, 'message:new', {
        conversationId: payload.conversationId,
        message: result.message,
      });
      const states =
        result.memberStates ??
        result.memberIds.map((userId) => ({ userId, unreadCount: undefined, isMuted: false }));
      for (const ms of states) {
        this.emitter.emitToUser(ms.userId, 'conversation:updated', {
          conversationId: payload.conversationId,
          lastMessagePreview: result.lastMessagePreview,
          lastMessageAt: result.lastMessageAt,
          senderId: payload.senderId,
          senderName: result.senderName,
          unreadCount: ms.unreadCount,
          isMuted: ms.isMuted,
        });
      }
    }
    return result.message;
  }

  @MessagePattern(CHAT_PATTERNS.MESSAGES_EDIT)
  async editMessage(
    @Payload() payload: { messageId: string; userId: string; content: string }
  ) {
    const res = await this.chatService.editMessage(payload);
    this.emitter.emitToConversation(res.conversationId, 'message:updated', res);
    return res;
  }

  @MessagePattern(CHAT_PATTERNS.MESSAGES_DELETE)
  async deleteMessage(
    @Payload()
    payload: {
      messageId: string;
      userId: string;
      mode?: 'for-me' | 'recall';
    }
  ) {
    const res = await this.chatService.deleteMessage(payload);
    if (res.mode === 'recall') {
      this.emitter.emitToConversation(
        res.conversationId,
        'message:deleted',
        res
      );
    }
    return res;
  }

  @MessagePattern(CHAT_PATTERNS.MESSAGES_REACT)
  async reactMessage(
    @Payload()
    payload: {
      messageId: string;
      userId: string;
      emoji: string;
      action?: 'ADD' | 'REMOVE';
    }
  ) {
    const res = await this.chatService.reactMessage(payload);
    this.emitter.emitToConversation(res.conversationId, 'message:updated', res);
    return res;
  }

  @MessagePattern(CHAT_PATTERNS.MESSAGES_READ)
  async markRead(
    @Payload()
    payload: { conversationId?: string; messageId: string; userId: string }
  ) {
    const res = await this.chatService.markRead(payload);
    this.emitter.emitToConversation(res.conversationId, 'message:read', res);
    return res;
  }
}
