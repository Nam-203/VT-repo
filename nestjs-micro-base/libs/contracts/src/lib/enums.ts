/**
 * Shared domain enumerations across backend microservices and frontend apps.
 */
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

export enum ReportTargetType {
  USER = 'USER',
  POST = 'POST',
  REEL = 'REEL',
  MESSAGE = 'MESSAGE',
  COMMUNITY = 'COMMUNITY',
}

export enum ReportStatus {
  OPEN = 'OPEN',
  IN_REVIEW = 'IN_REVIEW',
  RESOLVED = 'RESOLVED',
  DISMISSED = 'DISMISSED',
}

export enum ModerationActionType {
  WARN = 'WARN',
  HIDE_CONTENT = 'HIDE_CONTENT',
  DELETE_CONTENT = 'DELETE_CONTENT',
  SUSPEND_USER = 'SUSPEND_USER',
  BAN_USER = 'BAN_USER',
  RESTORE_USER = 'RESTORE_USER',
  LOCK_COMMUNITY = 'LOCK_COMMUNITY',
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

export enum ConversationType {
  DIRECT = 'DIRECT',
  GROUP = 'GROUP',
}

export enum CallType {
  AUDIO = 'AUDIO',
  VIDEO = 'VIDEO',
}

export enum CallStatus {
  INITIATED = 'INITIATED',
  RINGING = 'RINGING',
  ACTIVE = 'ACTIVE',
  ENDED = 'ENDED',
  MISSED = 'MISSED',
  REJECTED = 'REJECTED',
  FAILED = 'FAILED',
}

export enum PlatformRole {
  USER = 'USER',
  CREATOR = 'CREATOR',
  MODERATOR = 'MODERATOR',
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}
