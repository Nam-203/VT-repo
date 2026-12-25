/**
 * Runtime-configurable system settings keys & default values.
 * Zero hardcoded limits scattered across frontend or backend.
 */
export interface FeedForYouWeights {
  like: number;
  reply: number;
  repost: number;
  quote: number;
  bookmark: number;
  decay: number;
}

export interface SystemSettingsMap {
  'post.max_length': number;
  'post.max_images': number;
  'post.edit_window_minutes': number;
  'media.image_max_size_mb': number;
  'reel.min_duration_seconds': number;
  'reel.max_duration_seconds': number;
  'reel.max_size_mb': number;
  'chat.max_group_members': number;
  'chat.recall_window_minutes': number;
  'call.max_group_participants': number;
  'call.ring_timeout_seconds': number;
  'account.delete_grace_days': number;
  'feed.for_you_weights': FeedForYouWeights;
  'ai.provider': string;
}

export type SystemSettingKey = keyof SystemSettingsMap;

export const DEFAULT_SYSTEM_SETTINGS: SystemSettingsMap = {
  'post.max_length': 500,
  'post.max_images': 4,
  'post.edit_window_minutes': 30,
  'media.image_max_size_mb': 10,
  'reel.min_duration_seconds': 3,
  'reel.max_duration_seconds': 180,
  'reel.max_size_mb': 150,
  'chat.max_group_members': 50,
  'chat.recall_window_minutes': 60,
  'call.max_group_participants': 8,
  'call.ring_timeout_seconds': 45,
  'account.delete_grace_days': 30,
  'feed.for_you_weights': {
    like: 1,
    reply: 3,
    repost: 2.5,
    quote: 3.5,
    bookmark: 2,
    decay: 1.5,
  },
  'ai.provider': 'gemini',
};

export const PUBLIC_SETTING_KEYS: readonly SystemSettingKey[] = [
  'post.max_length',
  'post.max_images',
  'post.edit_window_minutes',
  'media.image_max_size_mb',
  'reel.min_duration_seconds',
  'reel.max_duration_seconds',
  'reel.max_size_mb',
  'chat.max_group_members',
  'chat.recall_window_minutes',
  'call.max_group_participants',
];

export type PublicSystemSettings = Pick<
  SystemSettingsMap,
  | 'post.max_length'
  | 'post.max_images'
  | 'post.edit_window_minutes'
  | 'media.image_max_size_mb'
  | 'reel.min_duration_seconds'
  | 'reel.max_duration_seconds'
  | 'reel.max_size_mb'
  | 'chat.max_group_members'
  | 'chat.recall_window_minutes'
  | 'call.max_group_participants'
>;
