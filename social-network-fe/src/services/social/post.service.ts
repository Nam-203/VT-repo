import { apiRequest } from '@/lib/http/axios-client';
import type { CreatePostPayload, FeedPageResponse, PostDetail } from './types';

export const postService = {
  getFeed: async (tab: 'for-you' | 'following' | 'communities', cursor?: string) => {
    const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
    const path =
      tab === 'following'
        ? `/feed/following${qs}`
        : tab === 'communities'
          ? `/feed/communities${qs}`
          : `/feed/for-you${qs}`;
    const res = await apiRequest<FeedPageResponse | PostDetail[]>(path);
    if (Array.isArray(res.data)) {
      return { items: res.data, nextCursor: null };
    }
    return { items: res.data?.items ?? [], nextCursor: res.data?.nextCursor ?? null };
  },

  createPost: (payload: CreatePostPayload) =>
    apiRequest<PostDetail>('/posts', { method: 'POST', data: payload }),

  getPost: async (id: string) =>
    (await apiRequest<PostDetail>(`/posts/${encodeURIComponent(id)}`)).data,

  getPostReplies: async (id: string) =>
    (await apiRequest<PostDetail[]>(`/posts/${encodeURIComponent(id)}/replies`)).data ?? [],

  updatePost: (id: string, content: string) =>
    apiRequest<PostDetail>(`/posts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      data: { content },
    }),

  deletePost: (id: string) =>
    apiRequest(`/posts/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  replyPost: (id: string, content: string) =>
    apiRequest(`/posts/${encodeURIComponent(id)}/reply`, {
      method: 'POST',
      data: { content },
    }),

  toggleLike: (id: string, liked: boolean) =>
    apiRequest(`/posts/${encodeURIComponent(id)}/like`, {
      method: liked ? 'DELETE' : 'POST',
    }),

  toggleRepost: (id: string, reposted: boolean) =>
    apiRequest(`/posts/${encodeURIComponent(id)}/repost`, {
      method: reposted ? 'DELETE' : 'POST',
    }),

  toggleBookmark: (id: string, bookmarked: boolean) =>
    apiRequest(`/posts/${encodeURIComponent(id)}/bookmark`, {
      method: bookmarked ? 'DELETE' : 'POST',
    }),

  votePoll: (postId: string, optionId: string) =>
    apiRequest(`/posts/${encodeURIComponent(postId)}/poll/vote`, {
      method: 'POST',
      data: { optionId },
    }),

  requestUploadUrl: (payload: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    purpose: 'POST' | 'AVATAR' | 'COVER' | 'REEL' | 'MESSAGE';
  }) =>
    apiRequest<{ assetId: string; uploadUrl: string; publicUrl?: string }>(
      '/media/upload-url',
      { method: 'POST', data: payload }
    ),

  confirmUpload: (assetId: string) =>
    apiRequest(`/media/${encodeURIComponent(assetId)}/confirm`, { method: 'POST' }),

  uploadMedia: (
    file: File,
    purpose: 'POST' | 'AVATAR' | 'COVER' | 'REEL' | 'MESSAGE' = 'POST',
    onProgress?: (percent: number) => void
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('purpose', purpose);
    return apiRequest<{
      id: string;
      assetId: string;
      status: string;
      publicUrl: string;
      mimeType: string;
      type: 'IMAGE' | 'VIDEO';
    }>('/media/upload', {
      method: 'POST',
      data: formData,
      timeout: 180_000,
      headers: { 'Content-Type': undefined },
      onUploadProgress: (evt) => {
        if (!onProgress || !evt.total) return;
        onProgress(Math.min(100, Math.round((evt.loaded * 100) / evt.total)));
      },
    });
  },
};
