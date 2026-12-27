import { Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { RedisService } from '@libs/common';
import { ChatService } from '../chat/chat.service';
import { RealtimeEmitterService } from './realtime-emitter.service';

interface SocketUserData {
  userId: string;
}

function parseCookies(header?: string): Record<string, string> {
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = decodeURIComponent(pair.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

@WebSocketGateway({ namespace: '/' })
export class RealtimeGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleDestroy
{
  private readonly logger = new Logger(RealtimeGateway.name);
  private heartbeatTimer?: ReturnType<typeof setInterval>;

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly chatService: ChatService,
    private readonly emitter: RealtimeEmitterService
  ) {}

  private getConnectedSockets(target?: Server | null): Socket[] {
    const raw = (target as { sockets?: unknown } | null | undefined)?.sockets;
    if (raw instanceof Map) {
      return Array.from(raw.values()) as Socket[];
    }
    const nested = (raw as { sockets?: unknown } | undefined)?.sockets;
    if (nested instanceof Map) {
      return Array.from(nested.values()) as Socket[];
    }
    return [];
  }

  afterInit(server: Server): void {
    this.emitter.setServer(server);
    this.heartbeatTimer = setInterval(() => {
      const activeUserIds: string[] = [];
      for (const socket of this.getConnectedSockets(server)) {
        const uid = (socket.data as Partial<SocketUserData>).userId;
        if (uid) activeUserIds.push(uid);
      }
      if (activeUserIds.length > 0) {
        this.redisService
          .refreshPresenceSockets?.(activeUserIds)
          ?.catch(() => undefined);
      }
    }, 30_000);
    this.heartbeatTimer.unref?.();
    this.logger.log('Socket.IO RealtimeGateway initialized');
  }

  async onModuleDestroy(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = undefined;
    }
    const sockets = this.getConnectedSockets(this.server);
    if (sockets.length === 0) return;
    const cleanups: Promise<unknown>[] = [];
    for (const socket of sockets) {
      const uid = (socket.data as Partial<SocketUserData>).userId;
      if (uid) {
        cleanups.push(
          this.redisService.removeUserSocket(uid, socket.id).catch(() => undefined)
        );
      }
    }
    await Promise.all(cleanups);
  }

  private extractToken(client: Socket): string | null {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.trim();
    }
    const authHeader = client.handshake.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    const cookies = parseCookies(client.handshake.headers.cookie);
    return cookies.accessToken ?? cookies.access_token ?? null;
  }

  async handleConnection(client: Socket): Promise<void> {
    const token = this.extractToken(client);
    if (!token) {
      client.disconnect(true);
      return;
    }

    try {
      const secret = this.configService.get<string>('JWT_ACCESS_TOKEN_SECRET');
      if (!secret) throw new Error('JWT_ACCESS_TOKEN_SECRET missing');
      const payload = await this.jwtService.verifyAsync<{
        sub?: string;
        id?: string;
        type?: string;
        status?: boolean;
        familyId?: string;
        iat?: number;
      }>(token, {
        secret,
        algorithms: ['HS256'],
        issuer: this.configService.get<string>('JWT_ISSUER') ?? 'auth-service',
        audience:
          this.configService.get<string>('JWT_AUDIENCE') ?? 'api-gateway',
      });

      const userId = payload.sub ?? payload.id;
      if (!userId || payload.type !== 'access' || payload.status === false) {
        client.disconnect(true);
        return;
      }

      const revoked = await this.redisService.isAccessTokenRevoked({
        userId,
        familyId: payload.familyId,
        issuedAtSeconds: payload.iat,
      });
      if (revoked) {
        client.emit('session:revoked', { reason: 'LOGOUT_ALL' });
        client.disconnect(true);
        return;
      }

      (client.data as SocketUserData).userId = userId;
      await client.join(`user:${userId}`);
      const activeCount = await this.redisService.addUserSocket(
        userId,
        client.id
      );
      await this.redisService.setUserLastSeen(userId).catch(() => undefined);
      if (activeCount === 1) {
        this.emitter.broadcastPresence(userId, true);
      }
    } catch {
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const userId = (client.data as Partial<SocketUserData>).userId;
    if (!userId) return;
    try {
      const remaining = await this.redisService.removeUserSocket(
        userId,
        client.id
      );
      if (remaining === 0) {
        await this.redisService.setUserLastSeen(userId).catch(() => undefined);
        this.emitter.broadcastPresence(userId, false);
      }
    } catch {
      // ignore Redis error during disconnect cleanup
    }
  }

  private getUserId(client: Socket): string | null {
    return (client.data as Partial<SocketUserData>).userId ?? null;
  }

  @SubscribeMessage('conversation:join')
  async handleJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId: string }
  ) {
    const userId = this.getUserId(client);
    if (!userId || !payload?.conversationId) {
      return { ok: false, errorCode: 'UNAUTHORIZED' };
    }
    const member = await this.chatService.isMember(
      payload.conversationId,
      userId
    );
    if (!member) {
      return { ok: false, errorCode: 'FORBIDDEN' };
    }
    await client.join(`conv:${payload.conversationId}`);
    return { ok: true };
  }

  @SubscribeMessage('conversation:leave')
  async handleLeaveConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId: string }
  ) {
    if (payload?.conversationId) {
      await client.leave(`conv:${payload.conversationId}`);
    }
  }

  @SubscribeMessage('message:send')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      conversationId: string;
      clientMessageId: string;
      type?: 'TEXT' | 'MEDIA';
      content?: string;
      attachmentMediaIds?: string[];
      attachments?: Array<{ url: string; type?: 'IMAGE' | 'VIDEO' | 'FILE'; mimeType?: string }>;
      replyToMessageId?: string;
    }
  ) {
    const userId = this.getUserId(client);
    if (!userId) return { ok: false, errorCode: 'UNAUTHORIZED' };

    const allowed = await this.redisService.checkRateLimit(
      `rl:msg:${userId}`,
      20,
      10
    );
    if (!allowed) {
      return { ok: false, errorCode: 'RATE_LIMITED', message: 'Gửi quá nhanh' };
    }

    try {
      const result = await this.chatService.sendMessage({
        ...payload,
        senderId: userId,
      });

      if (!result.duplicate) {
        this.emitter.emitToConversation(payload.conversationId, 'message:new', {
          conversationId: payload.conversationId,
          message: result.message,
        });
        this.emitter.emitToUser(userId, 'message:delivered', {
          conversationId: payload.conversationId,
          clientMessageId: payload.clientMessageId,
          messageId: result.message.id,
          sentAt: result.message.createdAt,
        });
        const states =
          result.memberStates ??
          result.memberIds.map((memberId) => ({
            userId: memberId,
            unreadCount: undefined,
            isMuted: false,
          }));
        for (const ms of states) {
          this.emitter.emitToUser(ms.userId, 'conversation:updated', {
            conversationId: payload.conversationId,
            lastMessagePreview: result.lastMessagePreview,
            lastMessageAt: result.lastMessageAt,
            senderId: userId,
            senderName: result.senderName,
            unreadCount: ms.unreadCount,
            isMuted: ms.isMuted,
          });
        }
      }

      return {
        ok: true,
        messageId: result.message.id,
        sentAt: result.message.createdAt,
      };
    } catch (error) {
      return {
        ok: false,
        errorCode: 'MESSAGE_SEND_FAILED',
        message: error instanceof Error ? error.message : 'Send failed',
      };
    }
  }

  @SubscribeMessage('message:edit')
  async handleEditMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { messageId: string; content: string }
  ) {
    const userId = this.getUserId(client);
    if (!userId) return { ok: false, errorCode: 'UNAUTHORIZED' };
    try {
      const res = await this.chatService.editMessage({
        messageId: payload.messageId,
        userId,
        content: payload.content,
      });
      this.emitter.emitToConversation(res.conversationId, 'message:updated', res);
      return { ok: true, editedAt: res.editedAt };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : 'Edit failed',
      };
    }
  }

  @SubscribeMessage('message:delete')
  async handleDeleteMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { messageId: string; mode: 'for-me' | 'recall' }
  ) {
    const userId = this.getUserId(client);
    if (!userId) return { ok: false, errorCode: 'UNAUTHORIZED' };
    try {
      const res = await this.chatService.deleteMessage({
        messageId: payload.messageId,
        userId,
        mode: payload.mode,
      });
      if (res.mode === 'recall') {
        this.emitter.emitToConversation(
          res.conversationId,
          'message:deleted',
          res
        );
      }
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : 'Delete failed',
      };
    }
  }

  @SubscribeMessage('message:read')
  async handleReadMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId: string; messageId: string }
  ) {
    const userId = this.getUserId(client);
    if (!userId) return { ok: false, errorCode: 'UNAUTHORIZED' };
    try {
      const res = await this.chatService.markRead({
        conversationId: payload.conversationId,
        messageId: payload.messageId,
        userId,
      });
      this.emitter.emitToConversation(res.conversationId, 'message:read', res);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : 'Read failed',
      };
    }
  }

  @SubscribeMessage('message:reaction')
  async handleReaction(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { messageId: string; emoji: string; action: 'ADD' | 'REMOVE' }
  ) {
    const userId = this.getUserId(client);
    if (!userId) return { ok: false, errorCode: 'UNAUTHORIZED' };
    const allowed = await this.redisService.checkRateLimit(
      `rl:react:${userId}`,
      15,
      10
    );
    if (!allowed) return { ok: false, errorCode: 'RATE_LIMITED' };
    try {
      const res = await this.chatService.reactMessage({
        messageId: payload.messageId,
        userId,
        emoji: payload.emoji,
        action: payload.action,
      });
      this.emitter.emitToConversation(res.conversationId, 'message:updated', res);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : 'Reaction failed',
      };
    }
  }

  @SubscribeMessage('typing:start')
  async handleTypingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId: string }
  ) {
    const userId = this.getUserId(client);
    if (!userId || !payload?.conversationId) return;
    const inRoom =
      client.rooms.has(`conv:${payload.conversationId}`) ||
      (await this.chatService.isMember(payload.conversationId, userId));
    if (!inRoom) return;
    const allowed = await this.redisService.checkRateLimit(
      `rl:typing:${userId}:${payload.conversationId}`,
      1,
      2
    );
    if (!allowed) return;
    await this.redisService.setTyping(payload.conversationId, userId, 6);
    this.emitter.emitToConversationExcept(
      payload.conversationId,
      client.id,
      'typing:update',
      { conversationId: payload.conversationId, userId, isTyping: true }
    );
  }

  @SubscribeMessage('typing:stop')
  async handleTypingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId: string }
  ) {
    const userId = this.getUserId(client);
    if (!userId || !payload?.conversationId) return;
    const inRoom =
      client.rooms.has(`conv:${payload.conversationId}`) ||
      (await this.chatService.isMember(payload.conversationId, userId));
    if (!inRoom) return;
    await this.redisService.clearTyping(payload.conversationId, userId);
    this.emitter.emitToConversationExcept(
      payload.conversationId,
      client.id,
      'typing:update',
      { conversationId: payload.conversationId, userId, isTyping: false }
    );
  }
}
