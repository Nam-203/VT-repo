export interface NotificationItem {
  id: string;
  type: string;
  preview: string;
  actorName?: string;
  actorAvatar?: string | null;
  isRead: boolean;
  createdAt: string;
  entityId?: string;
}

export interface NotificationPreferences {
  like: boolean;
  reply: boolean;
  repost: boolean;
  follow: boolean;
  mention: boolean;
  message: boolean;
  call: boolean;
}

export interface BookmarkItem extends Partial<PostDetail> {
  id: string;
  bookmarkKind?: 'POST' | 'REEL';
  videoUrl?: string;
  thumbnailUrl?: string | null;
  caption?: string;
  viewsCount?: number;
  commentsCount?: number;
  bookmarkedAt?: string;
  createdAt: string;
}

export interface CommunityItem {
  id: string;
  slug: string;
  name: string;
  description?: string;
  rules?: string;
  membersCount?: number;
  postsCount?: number;
  isPrivate?: boolean;
  isJoined?: boolean;
  memberStatus?: 'ACTIVE' | 'PENDING' | 'BANNED' | null;
  memberRole?: string | null;
}

export interface CommunityMemberRow {
  userId: string;
  role: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  joinedAt: string;
}

export interface PendingCommunityMemberRow {
  userId: string;
  status: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  requestedAt: string;
}

export interface TrendingHashtag {
  tag: string;
  postsCount: number;
}

export interface ConversationItem {
  id: string;
  title?: string;
  type: 'DIRECT' | 'GROUP';
  peerUserId?: string;
  peerAvatarUrl?: string | null;
  peerIsOnline?: boolean;
  peerLastSeenAt?: string | null;
  lastMessagePreview?: string;
  lastMessageAt?: string;
  unreadCount?: number;
  isPinned?: boolean;
  isMuted?: boolean;
  isArchived?: boolean;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  reacted?: boolean;
}

export interface MessageItem {
  id: string;
  clientMessageId?: string;
  senderId: string;
  content: string;
  createdAt: string;
  editedAt?: string;
  recalledAt?: string;
  replyTo?: { id: string; content: string; senderName?: string } | null;
  reactions?: MessageReaction[];
  attachments?: Array<{ url: string; type: 'IMAGE' | 'VIDEO' | 'FILE'; mimeType?: string }>;
  status?: 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'deleted';
}

export interface CallTokenResponse {
  token: string;
  url: string;
  roomName: string;
}

export interface CallHistoryItem {
  id: string;
  conversationId: string;
  callType: 'AUDIO' | 'VIDEO';
  status: string;
  peerName: string;
  durationSeconds?: number;
  startedAt: string;
}

export interface PublicProfile {
  userId: string;
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  isPrivate?: boolean;
  followersCount?: number;
  followingCount?: number;
  isFollowing?: boolean;
  isRequested?: boolean;
  isBlocked?: boolean;
  isMuted?: boolean;
}

export interface SocialUserRow {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string | null;
  isFollowing?: boolean;
}

export interface FollowRequestRow {
  id: string;
  requesterId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  createdAt: string;
}

export interface PostPollOption {
  id: string;
  text: string;
  votesCount: number;
  voted?: boolean;
}

export interface PostMediaItem {
  id: string;
  url: string;
  type: 'IMAGE' | 'VIDEO';
  alt?: string;
}

export interface PostDetail {
  id: string;
  authorId?: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string | null;
  content: string;
  contentWarning?: string | null;
  media?: PostMediaItem[];
  poll?: {
    id: string;
    expiresAt?: string;
    options: PostPollOption[];
    totalVotes: number;
  } | null;
  quotedPost?: {
    id: string;
    authorName: string;
    authorUsername: string;
    content: string;
  } | null;
  likesCount?: number;
  repliesCount?: number;
  repostsCount?: number;
  isLiked?: boolean;
  isReposted?: boolean;
  isBookmarked?: boolean;
  createdAt: string;
}

export interface FeedPageResponse {
  items: PostDetail[];
  nextCursor?: string | null;
}

export interface CreatePostPayload {
  content: string;
  contentWarning?: string;
  visibility?: 'PUBLIC' | 'FOLLOWERS';
  pollOptions?: string[];
  mediaIds?: string[];
  communityId?: string;
}

export interface ReportPayload {
  targetType: 'USER' | 'POST' | 'MESSAGE' | 'COMMUNITY';
  targetId: string;
  reasonCode: string;
  description?: string;
}

export function unwrapList<T>(data: T[] | { items?: T[] } | undefined): T[] {
  if (Array.isArray(data)) return data;
  return data?.items ?? [];
}
