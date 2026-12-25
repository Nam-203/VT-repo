import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { DmPrivacy } from '@libs/contracts';

export interface NotificationPreferencesMap {
  like: boolean;
  reply: boolean;
  repost: boolean;
  follow: boolean;
  mention: boolean;
  message: boolean;
  call: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferencesMap = {
  like: true,
  reply: true,
  repost: true,
  follow: true,
  mention: true,
  message: true,
  call: true,
};

@Entity({ schema: 'social', name: 'user_settings' })
export class UserSettings {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({
    name: 'dm_privacy',
    type: 'varchar',
    length: 24,
    default: DmPrivacy.EVERYONE,
  })
  dmPrivacy!: DmPrivacy;

  @Column({ type: 'varchar', length: 10, default: 'vi' })
  language!: string;

  @Column({
    name: 'notification_preferences',
    type: 'jsonb',
    default: () =>
      `'{"like":true,"reply":true,"repost":true,"follow":true,"mention":true,"message":true,"call":true}'::jsonb`,
  })
  notificationPreferences!: NotificationPreferencesMap;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
