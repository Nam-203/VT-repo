import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { NOTIFICATION_PATTERNS, PUSH_PATTERNS } from '@libs/contracts';
import {
  CreateNotificationInput,
  NotificationsService,
} from './notifications.service';

@Controller()
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @MessagePattern(NOTIFICATION_PATTERNS.LIST)
  list(@Payload() payload: { userId: string; filter?: string; limit?: number }) {
    return this.notificationsService.list(payload);
  }

  @MessagePattern(NOTIFICATION_PATTERNS.UNREAD_COUNT)
  unreadCount(@Payload() payload: { userId: string }) {
    return this.notificationsService.unreadCount(payload.userId);
  }

  @MessagePattern(NOTIFICATION_PATTERNS.MARK_READ)
  markRead(@Payload() payload: { id: string; userId: string }) {
    return this.notificationsService.markRead(payload.id, payload.userId);
  }

  @MessagePattern(NOTIFICATION_PATTERNS.MARK_ALL_READ)
  markAllRead(@Payload() payload: { userId: string }) {
    return this.notificationsService.markAllRead(payload.userId);
  }

  @MessagePattern(NOTIFICATION_PATTERNS.CREATE)
  create(@Payload() payload: CreateNotificationInput) {
    return this.notificationsService.createNotification(payload);
  }

  @MessagePattern(PUSH_PATTERNS.SUBSCRIBE)
  subscribePush(
    @Payload()
    payload: { userId: string; endpoint: string; p256dh: string; auth: string }
  ) {
    return this.notificationsService.subscribePush(payload);
  }

  @MessagePattern(PUSH_PATTERNS.UNSUBSCRIBE)
  unsubscribePush(@Payload() payload: { userId: string; endpoint: string }) {
    return this.notificationsService.unsubscribePush(payload);
  }
}
