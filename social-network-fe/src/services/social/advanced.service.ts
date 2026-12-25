import { apiRequest } from '@/lib/http/axios-client';
import type { PostDetail } from './types';

export type AiAssistMode =
  | 'rewrite'
  | 'spellcheck'
  | 'translate_vi_en'
  | 'translate_en_vi'
  | 'hashtags'
  | 'summarize';

export interface AiAssistResponse {
  mode: AiAssistMode;
  suggestion: string;
  hashtags?: string[];
  provider: 'gemini' | 'local-fallback';
  note: string;
}

export interface DraftItem {
  id: string;
  content: string;
  contentWarning?: string | null;
  mediaIds: string[];
  pollOptions: string[];
  scheduledAt?: string | null;
  status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';
  publishedPostId?: string | null;
  updatedAt: string;
}

export interface CreatorAnalytics {
  totalPosts: number;
  totalLikes: number;
  totalReplies: number;
  totalReposts: number;
  totalReels: number;
  totalReelViews: number;
  followersCount: number;
  topPosts: Array<{
    id: string;
    content: string;
    likesCount: number;
    repliesCount: number;
    repostsCount: number;
    createdAt: string;
  }>;
}

export interface CustomFeedItem {
  id: string;
  ownerId: string;
  name: string;
  description?: string | null;
  hashtags: string[];
  communityIds: string[];
  authorIds: string[];
  isPublic: boolean;
  createdAt: string;
}

export interface PasskeyItem {
  id: string;
  credentialId: string;
  deviceName: string;
  createdAt: string;
}

export const advancedService = {
  aiAssist: (payload: { mode: AiAssistMode; text?: string; postId?: string }) =>
    apiRequest<AiAssistResponse>('/ai/assist', { method: 'POST', data: payload }),

  getDrafts: async () =>
    (await apiRequest<DraftItem[]>('/creator/drafts')).data ?? [],

  saveDraft: (payload: {
    id?: string;
    content: string;
    scheduledAt?: string | null;
    contentWarning?: string | null;
  }) => apiRequest<DraftItem>('/creator/drafts', { method: 'POST', data: payload }),

  deleteDraft: (id: string) =>
    apiRequest(`/creator/drafts/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  publishDraft: (id: string) =>
    apiRequest(`/creator/drafts/${encodeURIComponent(id)}/publish`, { method: 'POST' }),

  getCreatorAnalytics: async () =>
    (await apiRequest<CreatorAnalytics>('/creator/analytics')).data,

  getCustomFeeds: async () =>
    (await apiRequest<CustomFeedItem[]>('/custom-feeds')).data ?? [],

  createCustomFeed: (payload: {
    name: string;
    description?: string;
    hashtags?: string[];
    isPublic?: boolean;
  }) => apiRequest<CustomFeedItem>('/custom-feeds', { method: 'POST', data: payload }),

  deleteCustomFeed: (id: string) =>
    apiRequest(`/custom-feeds/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getCustomFeedPosts: async (id: string) =>
    (
      await apiRequest<{ items: PostDetail[] }>(
        `/custom-feeds/${encodeURIComponent(id)}/posts`
      )
    ).data?.items ?? [],

  getPasskeys: async () =>
    (await apiRequest<PasskeyItem[]>('/auth/passkeys')).data ?? [],

  getPasskeyRegisterOptions: () =>
    apiRequest<{
      challenge: string;
      rp: { name: string; id: string };
      user: { id: string; name: string; displayName: string };
    }>('/auth/passkeys/register/options', { method: 'POST', data: {} }),

  verifyPasskeyRegister: (payload: {
    credentialId: string;
    publicKey: string;
    deviceName?: string;
    challenge?: string;
    clientDataJSON?: string;
  }) =>
    apiRequest<PasskeyItem>('/auth/passkeys/register/verify', {
      method: 'POST',
      data: payload,
    }),

  deletePasskey: (id: string) =>
    apiRequest(`/auth/passkeys/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  subscribePush: (payload: { endpoint: string; p256dh: string; auth: string }) =>
    apiRequest('/notifications/push/subscribe', { method: 'POST', data: payload }),
};
