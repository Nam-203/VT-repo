import { apiRequest } from '@/lib/http/axios-client';

export interface ReelItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string | null;
  videoUrl: string;
  thumbnailUrl?: string | null;
  caption: string;
  durationSeconds: number;
  viewsCount: number;
  likesCount: number;
  commentsCount: number;
  bookmarksCount: number;
  isLiked: boolean;
  isBookmarked: boolean;
  createdAt: string;
}

export interface ReelCommentItem {
  id: string;
  reelId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string | null;
  content: string;
  createdAt: string;
}

export const reelsService = {
  getReels: async (cursor?: string, authorUsername?: string) => {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    if (authorUsername?.trim()) params.set('authorUsername', authorUsername.trim());
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest<{ items: ReelItem[]; nextCursor: string | null }>(`/reels${qs}`);
    return res.data ?? { items: [], nextCursor: null };
  },

  createReel: (payload: {
    mediaAssetId: string;
    caption?: string;
    durationSeconds?: number;
  }) => apiRequest<ReelItem>('/reels', { method: 'POST', data: payload }),

  deleteReel: (id: string) =>
    apiRequest(`/reels/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  toggleReelLike: (id: string, liked: boolean) =>
    apiRequest(`/reels/${encodeURIComponent(id)}/like`, {
      method: liked ? 'DELETE' : 'POST',
    }),

  toggleReelBookmark: (id: string, bookmarked: boolean) =>
    apiRequest(`/reels/${encodeURIComponent(id)}/bookmark`, {
      method: bookmarked ? 'DELETE' : 'POST',
    }),

  getReelComments: async (id: string) =>
    (await apiRequest<ReelCommentItem[]>(`/reels/${encodeURIComponent(id)}/comments`)).data ?? [],

  createReelComment: (id: string, content: string) =>
    apiRequest<ReelCommentItem>(`/reels/${encodeURIComponent(id)}/comments`, {
      method: 'POST',
      data: { content },
    }),

  recordReelView: (id: string) =>
    apiRequest(`/reels/${encodeURIComponent(id)}/view`, { method: 'POST' }),
};
