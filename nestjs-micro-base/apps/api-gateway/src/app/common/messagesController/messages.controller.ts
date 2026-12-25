import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser } from '@libs/common';
import { CHAT_PATTERNS } from '@libs/contracts';

@Controller()
@ApiTags('messages')
@ApiBearerAuth()
export class MessagesController {
  constructor(private readonly clientService: ClientService) {}

  @Get('conversations')
  @ApiOperation({ summary: 'List active conversations for current user' })
  listConversations(@CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(
        CHAT_PATTERNS.CONVERSATIONS_LIST,
        { userId }
      )
    );
  }

  @Post('conversations')
  @ApiOperation({ summary: 'Create a DIRECT or GROUP conversation' })
  createConversation(
    @CurrentUser('userId') creatorId: string,
    @Body()
    body: {
      type?: 'DIRECT' | 'GROUP';
      title?: string;
      participantUsernames?: string[];
      participantIds?: string[];
    }
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(
        CHAT_PATTERNS.CONVERSATIONS_CREATE,
        {
          creatorId,
          type: body?.type ?? 'DIRECT',
          title: body?.title,
          participantUsernames: body?.participantUsernames,
          participantIds: body?.participantIds,
        }
      )
    );
  }

  @Patch('conversations/:id/preferences')
  @ApiOperation({ summary: 'Pin, mute, or archive a conversation' })
  updatePreferences(
    @Param('id', ParseUUIDPipe) conversationId: string,
    @CurrentUser('userId') userId: string,
    @Body()
    body: { isPinned?: boolean; isMuted?: boolean; isArchived?: boolean }
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(
        CHAT_PATTERNS.CONVERSATIONS_PREFS,
        { conversationId, userId, ...body }
      )
    );
  }

  @Delete('conversations/:id')
  @ApiOperation({ summary: 'Delete (hide) or leave a conversation for current user' })
  deleteConversation(
    @Param('id', ParseUUIDPipe) conversationId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(
        CHAT_PATTERNS.CONVERSATIONS_DELETE,
        { conversationId, userId }
      )
    );
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'List/search/sync messages in a conversation' })
  listMessages(
    @Param('id', ParseUUIDPipe) conversationId: string,
    @CurrentUser('userId') userId: string,
    @Query('q') q?: string,
    @Query('afterId') afterId?: string,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(CHAT_PATTERNS.MESSAGES_LIST, {
        conversationId,
        userId,
        q,
        afterId,
        limit: limit ? Number(limit) : 50,
      })
    );
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Send a message (persist-before-deliver)' })
  sendMessage(
    @Param('id', ParseUUIDPipe) conversationId: string,
    @CurrentUser('userId') senderId: string,
    @Body()
    body: {
      clientMessageId?: string;
      type?: 'TEXT' | 'MEDIA' | 'SYSTEM';
      content?: string;
      attachmentMediaIds?: string[];
      attachments?: Array<{ url: string; type?: 'IMAGE' | 'VIDEO' | 'FILE'; mimeType?: string }>;
      replyToMessageId?: string;
    }
  ) {
    if (!body?.content?.trim() && !(body?.attachmentMediaIds?.length) && !(body?.attachments?.length)) {
      throw new BadRequestException('Message content is required');
    }
    return firstValueFrom(
      this.clientService.realtimeClient.send(CHAT_PATTERNS.MESSAGES_SEND, {
        conversationId,
        senderId,
        clientMessageId: body.clientMessageId ?? randomUUID(),
        type: body.type ?? (body.attachments?.length ? 'MEDIA' : 'TEXT'),
        content: body.content,
        attachmentMediaIds: body.attachmentMediaIds,
        attachments: body.attachments,
        replyToMessageId: body.replyToMessageId,
      })
    );
  }

  @Patch('messages/:id')
  @ApiOperation({ summary: 'Edit your own message' })
  editMessage(
    @Param('id') messageId: string,
    @CurrentUser('userId') userId: string,
    @Body('content') content: string
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(CHAT_PATTERNS.MESSAGES_EDIT, {
        messageId,
        userId,
        content,
      })
    );
  }

  @Delete('messages/:id')
  @ApiOperation({ summary: 'Delete message for me or recall' })
  deleteMessage(
    @Param('id') messageId: string,
    @CurrentUser('userId') userId: string,
    @Query('mode') mode?: 'for-me' | 'recall'
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(CHAT_PATTERNS.MESSAGES_DELETE, {
        messageId,
        userId,
        mode: mode ?? 'recall',
      })
    );
  }

  @Post('messages/:id/reactions')
  @ApiOperation({ summary: 'Add or toggle a message reaction' })
  reactMessage(
    @Param('id') messageId: string,
    @CurrentUser('userId') userId: string,
    @Body() body: { emoji: string; action?: 'ADD' | 'REMOVE' }
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(CHAT_PATTERNS.MESSAGES_REACT, {
        messageId,
        userId,
        emoji: body?.emoji,
        action: body?.action,
      })
    );
  }

  @Post('messages/:id/read')
  @ApiOperation({ summary: 'Mark message as read' })
  markRead(
    @Param('id') messageId: string,
    @CurrentUser('userId') userId: string,
    @Body('conversationId') conversationId?: string
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(CHAT_PATTERNS.MESSAGES_READ, {
        messageId,
        userId,
        conversationId,
      })
    );
  }
}
