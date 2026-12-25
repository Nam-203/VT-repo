/**
 * TCP RPC message pattern constants for new domain microservices.
 * Existing auth-service patterns remain in @libs/common MESSAGEPATTERN for backwards compatibility.
 */
export const ADMIN_PATTERNS = {
  OVERVIEW: 'admin.overview',
  USERS_LIST: 'admin.users.list',
  USERS_GET: 'admin.users.get',
  USERS_SUSPEND: 'admin.users.suspend',
  USERS_BAN: 'admin.users.ban',
  USERS_RESTORE: 'admin.users.restore',
  USERS_REVOKE_SESSIONS: 'admin.users.revoke_sessions',
  USERS_UPDATE_ROLES: 'admin.users.update_roles',
  ROLES_LIST: 'admin.roles.list',
  AUDIT_LOGS_LIST: 'admin.audit_logs.list',
} as const;

export const AUTH_EXTRA_PATTERNS = {
  CHANGE_PASSWORD_DIRECT: 'auth.password.change_direct',
  DELETE_ACCOUNT_DIRECT: 'auth.account.delete_direct',
  SESSIONS_LIST: 'auth.sessions.list',
  OAUTH_LOGIN: 'auth.oauth.login',
  REGENERATE_RECOVERY_CODES: 'auth.2fa.regenerate_recovery_codes',
  SECURITY_STATUS: 'auth.security.status',
} as const;

export const SOCIAL_PATTERNS = {
  HEALTH: 'social.health',
  // Settings
  SETTINGS_GET_PUBLIC: 'social.settings.get_public',
  SETTINGS_GET_ALL: 'social.settings.get_all',
  SETTINGS_UPDATE: 'social.settings.update',
  // Profiles
  PROFILE_GET_ME: 'social.profile.get_me',
  PROFILE_UPDATE_ME: 'social.profile.update_me',
  PROFILE_UPDATE_SETTINGS: 'social.profile.update_settings',
  PROFILE_GET_BY_USERNAME: 'social.profile.get_by_username',
  PROFILE_ENSURE_EXISTS: 'social.profile.ensure_exists',
  NOTIFICATION_PREFS_GET: 'social.notifications.prefs_get',
  NOTIFICATION_PREFS_UPDATE: 'social.notifications.prefs_update',
  // Social graph
  FOLLOW: 'social.graph.follow',
  UNFOLLOW: 'social.graph.unfollow',
  REMOVE_FOLLOWER: 'social.graph.remove_follower',
  FOLLOWERS_LIST: 'social.graph.followers_list',
  FOLLOWING_LIST: 'social.graph.following_list',
  FOLLOW_REQUESTS_LIST: 'social.graph.follow_requests_list',
  FOLLOW_REQUEST_ACCEPT: 'social.graph.follow_request_accept',
  FOLLOW_REQUEST_REJECT: 'social.graph.follow_request_reject',
  BLOCK: 'social.graph.block',
  UNBLOCK: 'social.graph.unblock',
  BLOCKS_LIST: 'social.graph.blocks_list',
  MUTE: 'social.graph.mute',
  UNMUTE: 'social.graph.unmute',
  MUTES_LIST: 'social.graph.mutes_list',
  SUGGESTIONS: 'social.graph.suggestions',
  CHECK_BLOCKED: 'social.graph.check_blocked',
} as const;

export const POST_PATTERNS = {
  CREATE: 'social.post.create',
  GET_BY_ID: 'social.post.get_by_id',
  UPDATE: 'social.post.update',
  DELETE: 'social.post.delete',
  REPLY: 'social.post.reply',
  QUOTE: 'social.post.quote',
  LIKE: 'social.post.like',
  UNLIKE: 'social.post.unlike',
  REPOST: 'social.post.repost',
  UNREPOST: 'social.post.unrepost',
  BOOKMARK: 'social.post.bookmark',
  UNBOOKMARK: 'social.post.unbookmark',
  BOOKMARKS_LIST: 'social.post.bookmarks_list',
  POLL_VOTE: 'social.post.poll_vote',
  BY_USER: 'social.post.by_user',
  REPLIES: 'social.post.replies',
} as const;

export const FEED_PATTERNS = {
  FOLLOWING: 'social.feed.following',
  FOR_YOU: 'social.feed.for_you',
  COMMUNITIES: 'social.feed.communities',
  BY_HASHTAG: 'social.feed.by_hashtag',
} as const;

export const REALTIME_PATTERNS = {
  HEALTH: 'realtime.health',
  PRESENCE_GET: 'realtime.presence.get',
  DISCONNECT_USER: 'realtime.user.disconnect',
} as const;

export const MEDIA_PATTERNS = {
  UPLOAD_URL: 'social.media.upload_url',
  CONFIRM: 'social.media.confirm',
  REGISTER_LOCAL: 'social.media.register_local',
  GET_ASSET: 'social.media.get_asset',
} as const;

export const SEARCH_PATTERNS = {
  SEARCH: 'social.search.query',
  TRENDING: 'social.search.trending',
  EXPLORE: 'social.search.explore',
} as const;

export const NOTIFICATION_PATTERNS = {
  LIST: 'realtime.notifications.list',
  UNREAD_COUNT: 'realtime.notifications.unread_count',
  MARK_READ: 'realtime.notifications.mark_read',
  MARK_ALL_READ: 'realtime.notifications.mark_all_read',
  CREATE: 'realtime.notifications.create',
} as const;

export const CHAT_PATTERNS = {
  CONVERSATIONS_LIST: 'realtime.chat.conversations_list',
  CONVERSATIONS_CREATE: 'realtime.chat.conversations_create',
  CONVERSATIONS_PREFS: 'realtime.chat.conversations_prefs',
  CONVERSATIONS_DELETE: 'realtime.chat.conversations_delete',
  MESSAGES_LIST: 'realtime.chat.messages_list',
  MESSAGES_SEND: 'realtime.chat.messages_send',
  MESSAGES_EDIT: 'realtime.chat.messages_edit',
  MESSAGES_DELETE: 'realtime.chat.messages_delete',
  MESSAGES_REACT: 'realtime.chat.messages_react',
  MESSAGES_READ: 'realtime.chat.messages_read',
} as const;

export const CALL_PATTERNS = {
  START: 'realtime.calls.start',
  ACCEPT: 'realtime.calls.accept',
  REJECT: 'realtime.calls.reject',
  END: 'realtime.calls.end',
  LEAVE: 'realtime.calls.leave',
  TOKEN: 'realtime.calls.token',
  HISTORY: 'realtime.calls.history',
  WEBHOOK: 'realtime.calls.webhook',
} as const;

export const COMMUNITY_PATTERNS = {
  LIST: 'social.communities.list',
  CREATE: 'social.communities.create',
  GET_BY_SLUG: 'social.communities.get_by_slug',
  JOIN: 'social.communities.join',
  LEAVE: 'social.communities.leave',
  MEMBERS_LIST: 'social.communities.members_list',
  POSTS_LIST: 'social.communities.posts_list',
  PENDING_LIST: 'social.communities.pending_list',
  MEMBER_REVIEW: 'social.communities.member_review',
  MEMBER_ROLE: 'social.communities.member_role',
  MEMBER_BAN: 'social.communities.member_ban',
} as const;

export const MODERATION_PATTERNS = {
  CREATE_REPORT: 'social.moderation.create_report',
  LIST_REPORTS: 'social.moderation.list_reports',
  RESOLVE_REPORT: 'social.moderation.resolve_report',
  CREATE_APPEAL: 'social.moderation.create_appeal',
  LIST_APPEALS: 'social.moderation.list_appeals',
  RESOLVE_APPEAL: 'social.moderation.resolve_appeal',
} as const;

export const REEL_PATTERNS = {
  CREATE: 'social.reels.create',
  LIST: 'social.reels.list',
  DELETE: 'social.reels.delete',
  LIKE: 'social.reels.like',
  UNLIKE: 'social.reels.unlike',
  BOOKMARK: 'social.reels.bookmark',
  UNBOOKMARK: 'social.reels.unbookmark',
  COMMENTS_LIST: 'social.reels.comments_list',
  COMMENTS_CREATE: 'social.reels.comments_create',
  VIEW: 'social.reels.view',
} as const;

export const AI_PATTERNS = {
  ASSIST: 'social.ai.assist',
} as const;

export const CREATOR_PATTERNS = {
  DRAFTS_LIST: 'social.creator.drafts_list',
  DRAFTS_SAVE: 'social.creator.drafts_save',
  DRAFTS_DELETE: 'social.creator.drafts_delete',
  DRAFTS_PUBLISH: 'social.creator.drafts_publish',
  PUBLISH_DUE: 'social.creator.publish_due',
  ANALYTICS: 'social.creator.analytics',
} as const;

export const CUSTOM_FEED_PATTERNS = {
  LIST: 'social.custom_feeds.list',
  CREATE: 'social.custom_feeds.create',
  DELETE: 'social.custom_feeds.delete',
  POSTS: 'social.custom_feeds.posts',
} as const;

export const PASSKEY_PATTERNS = {
  REGISTER_OPTIONS: 'auth.passkeys.register_options',
  REGISTER_VERIFY: 'auth.passkeys.register_verify',
  LOGIN_OPTIONS: 'auth.passkeys.login_options',
  LOGIN_VERIFY: 'auth.passkeys.login_verify',
  LIST: 'auth.passkeys.list',
  DELETE: 'auth.passkeys.delete',
} as const;

export const PUSH_PATTERNS = {
  SUBSCRIBE: 'realtime.push.subscribe',
  UNSUBSCRIBE: 'realtime.push.unsubscribe',
} as const;
