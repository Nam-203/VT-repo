import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { DataSource } from 'typeorm';
import { NOTIFICATION_PATTERNS } from '@libs/contracts';

export const REALTIME_TCP_CLIENT = 'REALTIME_TCP_CLIENT';

export type NotificationPrefKey =
  | 'like'
  | 'reply'
  | 'repost'
  | 'follow'
  | 'mention'
  | 'message'
  | 'call';

export interface NotifyPayload {
  recipientId: string;
  actorId: string;
  type: 'LIKE' | 'REPLY' | 'REPOST' | 'QUOTE' | 'MENTION' | 'FOLLOW' | 'FOLLOW_REQUEST' | 'SYSTEM' | 'MODERATION';
  entityId?: string | null;
  preview: string;
  prefKey?: NotificationPrefKey;
}

@Injectable()
export class RealtimeNotifyService implements OnModuleDestroy {
  private readonly logger = new Logger(RealtimeNotifyService.name);

  constructor(
    @Inject(REALTIME_TCP_CLIENT) private readonly realtimeClient: ClientProxy,
    private readonly dataSource: DataSource
  ) {}

  async onModuleDestroy(): Promise<void> {
    await this.realtimeClient.close().catch(() => undefined);
  }

  /**
   * Fire-and-forget realtime notification dispatch.
   * Never throws so social writes stay fast and reliable.
   */
  notify(payload: NotifyPayload): void {
    if (!payload.recipientId || !payload.actorId) return;
    if (payload.recipientId === payload.actorId) return;
    void this.dispatch(payload).catch((err) => {
      this.logger.warn(
        `Notification dispatch skipped (${payload.type}): ${err instanceof Error ? err.message : 'unknown'}`
      );
    });
  }

  private async dispatch(payload: NotifyPayload): Promise<void> {
    if (payload.prefKey) {
      const settingsRows = await this.dataSource.query(
        `SELECT "notification_preferences" AS prefs FROM "social"."user_settings" WHERE "user_id" = $1 LIMIT 1`,
        [payload.recipientId]
      );
      const prefs = settingsRows?.[0]?.prefs as Record<string, boolean> | undefined;
      if (prefs && prefs[payload.prefKey] === false) {
        return;
      }
    }

    const actorRows = await this.dataSource.query(
      `SELECT "display_name" AS "displayName", "username", "avatar_url" AS "avatarUrl"
       FROM "social"."user_profiles" WHERE "user_id" = $1 LIMIT 1`,
      [payload.actorId]
    );
    const actor = actorRows?.[0] as
      | { displayName?: string; username?: string; avatarUrl?: string | null }
      | undefined;

    await firstValueFrom(
      this.realtimeClient
        .send(NOTIFICATION_PATTERNS.CREATE, {
          recipientId: payload.recipientId,
          actorId: payload.actorId,
          actorName: actor?.displayName ?? actor?.username ?? 'Thành viên',
          actorAvatar: actor?.avatarUrl ?? null,
          type: payload.type,
          entityId: payload.entityId ?? null,
          preview: payload.preview.slice(0, 240),
        })
        .pipe(timeout(2000))
    );
  }
}
