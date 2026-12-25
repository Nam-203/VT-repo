import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RealtimeEmitterService } from '../gateway/realtime-emitter.service';
import { Notification } from './notification.entity';
import { PushSubscription } from './push-subscription.entity';

export interface CreateNotificationInput {
  recipientId: string;
  actorId?: string | null;
  actorName?: string | null;
  actorAvatar?: string | null;
  type: string;
  entityId?: string | null;
  preview: string;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notiRepo: Repository<Notification>,
    @InjectRepository(PushSubscription)
    private readonly pushRepo: Repository<PushSubscription>,
    private readonly emitter: RealtimeEmitterService
  ) {}

  private serialize(n: Notification) {
    return {
      id: n.id,
      type: n.type,
      preview: n.preview,
      actorName: n.actorName ?? undefined,
      actorAvatar: n.actorAvatar ?? null,
      isRead: n.isRead,
      entityId: n.entityId ?? undefined,
      createdAt: n.createdAt.toISOString(),
    };
  }

  async createNotification(input: CreateNotificationInput) {
    const saved = await this.notiRepo.save(
      this.notiRepo.create({
        recipientId: input.recipientId,
        actorId: input.actorId ?? null,
        actorName: input.actorName ?? null,
        actorAvatar: input.actorAvatar ?? null,
        type: input.type,
        entityId: input.entityId ?? null,
        preview: input.preview,
        isRead: false,
      })
    );
    const { count } = await this.unreadCount(input.recipientId);
    const serialized = this.serialize(saved);
    this.emitter.emitToUser(input.recipientId, 'notification:new', {
      notification: serialized,
      unreadCount: count,
    });
    return serialized;
  }

  async list(input: { userId: string; filter?: string; limit?: number }) {
    const limit = Math.min(100, Math.max(1, Number(input.limit) || 30));
    const qb = this.notiRepo
      .createQueryBuilder('n')
      .where('n.recipientId = :userId', { userId: input.userId });

    if (input.filter === 'unread') {
      qb.andWhere('n.isRead = false');
    } else if (input.filter === 'mentions') {
      qb.andWhere('n.type IN (:...mentionTypes)', {
        mentionTypes: ['MENTION', 'REPLY', 'QUOTE'],
      });
    } else if (input.filter === 'follows') {
      qb.andWhere('n.type IN (:...followTypes)', {
        followTypes: ['FOLLOW', 'FOLLOW_REQUEST'],
      });
    } else if (input.filter === 'system') {
      qb.andWhere('n.type IN (:...systemTypes)', {
        systemTypes: ['SYSTEM', 'MODERATION'],
      });
    }

    const rows = await qb
      .orderBy('n.createdAt', 'DESC')
      .take(limit)
      .getMany();

    return rows.map((r) => this.serialize(r));
  }

  async unreadCount(userId: string): Promise<{ count: number }> {
    const count = await this.notiRepo.count({
      where: { recipientId: userId, isRead: false },
    });
    return { count };
  }

  async markRead(id: string, userId: string) {
    await this.notiRepo.update(
      { id, recipientId: userId },
      { isRead: true }
    );
    return this.unreadCount(userId);
  }

  async markAllRead(userId: string) {
    await this.notiRepo.update(
      { recipientId: userId, isRead: false },
      { isRead: true }
    );
    return { count: 0 };
  }

  async subscribePush(input: {
    userId: string;
    endpoint: string;
    p256dh: string;
    auth: string;
  }) {
    const existing = await this.pushRepo.findOne({
      where: { endpoint: input.endpoint },
    });
    if (existing) {
      existing.userId = input.userId;
      existing.p256dh = input.p256dh;
      existing.auth = input.auth;
      await this.pushRepo.save(existing);
      return { status: 'SUBSCRIBED', id: existing.id };
    }
    const saved = await this.pushRepo.save(
      this.pushRepo.create({
        userId: input.userId,
        endpoint: input.endpoint,
        p256dh: input.p256dh,
        auth: input.auth,
      })
    );
    return { status: 'SUBSCRIBED', id: saved.id };
  }

  async unsubscribePush(input: { userId: string; endpoint: string }) {
    await this.pushRepo.delete({
      userId: input.userId,
      endpoint: input.endpoint,
    });
    return { status: 'UNSUBSCRIBED' };
  }
}
