import { apiRequest } from '@/lib/http/axios-client';
import {
  unwrapList,
  type BookmarkItem,
  type CommunityItem,
  type CommunityMemberRow,
  type PendingCommunityMemberRow,
  type FollowRequestRow,
  type NotificationItem,
  type NotificationPreferences,
  type PostDetail,
  type PublicProfile,
  type ReportPayload,
  type SocialUserRow,
  type TrendingHashtag,
} from './types';

export const profileService = {
  updateProfile: (payload: Record<string, unknown>) =>
    apiRequest('/users/me', { method: 'PATCH', data: payload }),

  updateSettings: (payload: Record<string, unknown>) =>
    apiRequest('/users/me/settings', { method: 'PATCH', data: payload }),

  getPublicProfile: async (username: string) =>
    (await apiRequest<PublicProfile>(`/users/${encodeURIComponent(username)}`)).data,

  userAction: (userId: string, action: 'follow' | 'block' | 'mute') =>
    apiRequest(`/users/${userId}/${action}`, { method: 'POST' }),

  unblockUser: (userId: string) =>
    apiRequest(`/users/${userId}/block`, { method: 'DELETE' }),

  unfollowUser: (userId: string) =>
    apiRequest(`/users/${userId}/follow`, { method: 'DELETE' }),

  unmuteUser: (userId: string) =>
    apiRequest(`/users/${userId}/mute`, { method: 'DELETE' }),

  getUserPosts: async (username: string, tab: 'posts' | 'replies' | 'media' | 'likes' = 'posts') =>
    unwrapList(
      (
        await apiRequest<PostDetail[] | { items: PostDetail[] }>(
          `/users/${encodeURIComponent(username)}/posts?tab=${encodeURIComponent(tab)}`
        )
      ).data
    ),

  getFollowers: async (userId: string) =>
    unwrapList(
      (await apiRequest<SocialUserRow[] | { items: SocialUserRow[] }>(`/users/${userId}/followers`)).data
    ),

  getFollowing: async (userId: string) =>
    unwrapList(
      (await apiRequest<SocialUserRow[] | { items: SocialUserRow[] }>(`/users/${userId}/following`)).data
    ),

  getFollowRequests: async () =>
    unwrapList(
      (await apiRequest<FollowRequestRow[] | { items: FollowRequestRow[] }>('/users/me/follow-requests')).data
    ),

  respondFollowRequest: (requestId: string, action: 'accept' | 'reject') =>
    apiRequest(`/users/me/follow-requests/${encodeURIComponent(requestId)}/${action}`, {
      method: 'POST',
    }),

  getBlockedUsers: async () =>
    unwrapList(
      (await apiRequest<SocialUserRow[] | { items: SocialUserRow[] }>('/users/me/blocks')).data
    ),

  getMutedUsers: async () =>
    unwrapList(
      (await apiRequest<SocialUserRow[] | { items: SocialUserRow[] }>('/users/me/mutes')).data
    ),

  getNotifications: async (filter: string) =>
    unwrapList(
      (
        await apiRequest<NotificationItem[] | { items: NotificationItem[] }>(
          `/notifications?filter=${filter}`
        )
      ).data
    ),

  getUnreadNotificationCount: async () =>
    (await apiRequest<{ count: number }>('/notifications/unread-count')).data?.count ?? 0,

  markNotificationRead: async (id: string) =>
    (await apiRequest<{ count: number }>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    })).data,

  markAllNotificationsRead: () =>
    apiRequest('/notifications/read-all', { method: 'POST' }),

  getNotificationPreferences: async () =>
    (await apiRequest<NotificationPreferences>('/notifications/preferences')).data,

  updateNotificationPreferences: (payload: Partial<NotificationPreferences>) =>
    apiRequest<NotificationPreferences>('/notifications/preferences', {
      method: 'PATCH',
      data: payload,
    }),

  getBookmarks: async (filter: string) =>
    unwrapList(
      (await apiRequest<BookmarkItem[] | { items: BookmarkItem[] }>(`/bookmarks?type=${filter}`)).data
    ),

  getCommunities: async (tab: string) =>
    unwrapList(
      (await apiRequest<CommunityItem[] | { items: CommunityItem[] }>(`/communities?tab=${tab}`)).data
    ),

  createCommunity: (payload: {
    name: string;
    slug: string;
    description: string;
    isPrivate: boolean;
  }) => apiRequest('/communities', { method: 'POST', data: payload }),

  toggleCommunityMembership: (slug: string, joined: boolean) =>
    apiRequest(`/communities/${encodeURIComponent(slug)}/membership`, {
      method: joined ? 'DELETE' : 'POST',
    }),

  getCommunityDetail: async (slug: string) =>
    (await apiRequest<CommunityItem>(`/communities/${encodeURIComponent(slug)}`)).data,

  getCommunityMembers: async (slug: string) =>
    unwrapList(
      (
        await apiRequest<CommunityMemberRow[] | { items: CommunityMemberRow[] }>(
          `/communities/${encodeURIComponent(slug)}/members`
        )
      ).data
    ),

  getCommunityPosts: async (slug: string) =>
    unwrapList(
      (
        await apiRequest<PostDetail[] | { items: PostDetail[] }>(
          `/communities/${encodeURIComponent(slug)}/posts`
        )
      ).data
    ),

  getCommunityPendingMembers: async (slug: string) =>
    unwrapList(
      (
        await apiRequest<PendingCommunityMemberRow[] | { items: PendingCommunityMemberRow[] }>(
          `/communities/${encodeURIComponent(slug)}/members/pending`
        )
      ).data
    ),

  reviewCommunityMember: (slug: string, userId: string, action: 'approve' | 'reject') =>
    apiRequest(
      `/communities/${encodeURIComponent(slug)}/members/${encodeURIComponent(userId)}/review`,
      { method: 'POST', data: { action } }
    ),

  updateCommunityMemberRole: (slug: string, userId: string, role: 'MODERATOR' | 'MEMBER') =>
    apiRequest(
      `/communities/${encodeURIComponent(slug)}/members/${encodeURIComponent(userId)}/role`,
      { method: 'PATCH', data: { role } }
    ),

  setCommunityMemberBan: (slug: string, userId: string, ban: boolean) =>
    apiRequest(
      `/communities/${encodeURIComponent(slug)}/members/${encodeURIComponent(userId)}/ban`,
      { method: 'POST', data: { ban } }
    ),

  createReport: (payload: ReportPayload) =>
    apiRequest('/reports', { method: 'POST', data: payload }),

  createAppeal: (payload: { reportId: string; reason: string }) =>
    apiRequest('/appeals', { method: 'POST', data: payload }),

  search: (query: string, type = 'all') =>
    apiRequest<{
      users?: SocialUserRow[];
      posts?: PostDetail[];
      hashtags?: TrendingHashtag[];
      communities?: CommunityItem[];
    }>(`/search?q=${encodeURIComponent(query)}&type=${encodeURIComponent(type)}`),

  getTrending: async (limit = 6) =>
    (
      await apiRequest<{ hashtags: TrendingHashtag[]; posts: PostDetail[] }>(
        `/trending?limit=${limit}`
      )
    ).data,

  getExplore: async (limit = 15) =>
    (
      await apiRequest<{
        trendingHashtags: TrendingHashtag[];
        posts: PostDetail[];
        suggestedUsers: SocialUserRow[];
      }>(`/explore?limit=${limit}`)
    ).data,
};
