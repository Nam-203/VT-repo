export enum ErrorCode {
  AUTH_INVALID_CREDENTIALS = 'AUTH_INVALID_CREDENTIALS',
  AUTH_EMAIL_NOT_VERIFIED = 'AUTH_EMAIL_NOT_VERIFIED',
  AUTH_ACCOUNT_LOCKED_TEMP = 'AUTH_ACCOUNT_LOCKED_TEMP',
  AUTH_ACCOUNT_SUSPENDED = 'AUTH_ACCOUNT_SUSPENDED',
  AUTH_ACCOUNT_BANNED = 'AUTH_ACCOUNT_BANNED',
  AUTH_ACCOUNT_PENDING_DELETE = 'AUTH_ACCOUNT_PENDING_DELETE',
  AUTH_ACCOUNT_DELETED = 'AUTH_ACCOUNT_DELETED',
  AUTH_2FA_REQUIRED = 'AUTH_2FA_REQUIRED',
  AUTH_TOKEN_REVOKED = 'AUTH_TOKEN_REVOKED',
  AUTH_TOKEN_INVALID = 'AUTH_TOKEN_INVALID',
  AUTH_CSRF_INVALID = 'AUTH_CSRF_INVALID',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  SOCIAL_USER_NOT_FOUND = 'SOCIAL_USER_NOT_FOUND',
  SOCIAL_USERNAME_TAKEN = 'SOCIAL_USERNAME_TAKEN',
  SOCIAL_USER_BLOCKED = 'SOCIAL_USER_BLOCKED',
  SOCIAL_PRIVATE_ACCOUNT = 'SOCIAL_PRIVATE_ACCOUNT',
  SOCIAL_FOLLOW_REQUEST_EXISTS = 'SOCIAL_FOLLOW_REQUEST_EXISTS',
  SOCIAL_CANNOT_SELF_ACTION = 'SOCIAL_CANNOT_SELF_ACTION',
  POST_NOT_FOUND = 'POST_NOT_FOUND',
  POST_EDIT_WINDOW_EXPIRED = 'POST_EDIT_WINDOW_EXPIRED',
  POST_CONTENT_TOO_LONG = 'POST_CONTENT_TOO_LONG',
  MEDIA_INVALID_TYPE = 'MEDIA_INVALID_TYPE',
  MEDIA_NOT_READY = 'MEDIA_NOT_READY',
  CHAT_NOT_MEMBER = 'CHAT_NOT_MEMBER',
  CHAT_RECALL_WINDOW_EXPIRED = 'CHAT_RECALL_WINDOW_EXPIRED',
  CALL_ROOM_FULL = 'CALL_ROOM_FULL',
  CALL_NOT_RINGING = 'CALL_NOT_RINGING',
  ADMIN_FORBIDDEN = 'ADMIN_FORBIDDEN',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  RESOURCE_CONFLICT = 'RESOURCE_CONFLICT',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}

export enum AccountStatus {
  PENDING_VERIFY = 'PENDING_VERIFY',
  ACTIVE = 'ACTIVE',
  LOCKED_TEMP = 'LOCKED_TEMP',
  SUSPENDED = 'SUSPENDED',
  BANNED = 'BANNED',
  PENDING_DELETE = 'PENDING_DELETE',
  DELETED = 'DELETED',
}

export enum PostType {
  POST = 'POST',
  REPLY = 'REPLY',
  QUOTE = 'QUOTE',
  REEL = 'REEL',
  POLL = 'POLL',
}

export enum PostVisibility {
  PUBLIC = 'PUBLIC',
  FOLLOWERS = 'FOLLOWERS',
  COMMUNITY = 'COMMUNITY',
  PRIVATE = 'PRIVATE',
}

export enum MediaType {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  FILE = 'FILE',
}

export enum MediaStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  READY = 'READY',
  FAILED = 'FAILED',
}

export enum FollowRequestStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
}

export enum DmPrivacy {
  EVERYONE = 'EVERYONE',
  FOLLOWING = 'FOLLOWING',
  NONE = 'NONE',
}

export enum NotificationType {
  FOLLOW = 'FOLLOW',
  FOLLOW_REQUEST = 'FOLLOW_REQUEST',
  LIKE = 'LIKE',
  REPLY = 'REPLY',
  REPOST = 'REPOST',
  QUOTE = 'QUOTE',
  MENTION = 'MENTION',
  MESSAGE = 'MESSAGE',
  CALL = 'CALL',
  COMMUNITY = 'COMMUNITY',
  SYSTEM = 'SYSTEM',
}

export enum PlatformRole {
  USER = 'USER',
  CREATOR = 'CREATOR',
  MODERATOR = 'MODERATOR',
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export interface PublicSystemSettings {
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
}

export const DEFAULT_SYSTEM_SETTINGS: PublicSystemSettings = {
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
};
