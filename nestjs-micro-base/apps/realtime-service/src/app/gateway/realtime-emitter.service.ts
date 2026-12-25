import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

@Injectable()
export class RealtimeEmitterService {
  private server?: Server;

  setServer(server: Server): void {
    this.server = server;
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    if (!this.server || !userId) return;
    this.server.to(`user:${userId}`).emit(event, payload);
  }

  emitToConversation(
    conversationId: string,
    event: string,
    payload: unknown
  ): void {
    if (!this.server || !conversationId) return;
    this.server.to(`conv:${conversationId}`).emit(event, payload);
  }

  emitToConversationExcept(
    conversationId: string,
    excludeSocketId: string,
    event: string,
    payload: unknown
  ): void {
    if (!this.server || !conversationId) return;
    this.server
      .to(`conv:${conversationId}`)
      .except(excludeSocketId)
      .emit(event, payload);
  }

  broadcastPresence(userId: string, isOnline: boolean): void {
    if (!this.server) return;
    this.server.emit('user:presence', {
      userId,
      isOnline,
      lastSeenAt: new Date().toISOString(),
    });
  }

  async disconnectUser(
    userId: string,
    reason: 'BANNED' | 'SUSPENDED' | 'LOGOUT_ALL' = 'LOGOUT_ALL'
  ): Promise<void> {
    if (!this.server || !userId) return;
    const room = `user:${userId}`;
    this.server.to(room).emit('session:revoked', { reason });
    this.server.in(room).disconnectSockets(true);
  }
}
