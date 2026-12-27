'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/http/api-error';
import { socialService } from '@/services/social.service';
import { useAppDispatch } from '@/store/hooks';
import { setUnreadNotificationsCount } from '@/store/slices/realtime.slice';

function shouldRetrySocialQuery(failureCount: number, error: unknown): boolean {
  if (
    error instanceof ApiError &&
    (error.statusCode === 401 ||
      error.statusCode === 403 ||
      error.statusCode === 404 ||
      error.statusCode === 429 ||
      error.statusCode >= 500)
  ) {
    return false;
  }
  return failureCount < 1;
}

const STABLE_REALTIME_OPTIONS = {
  staleTime: 30_000,
  refetchOnWindowFocus: false,
  retry: shouldRetrySocialQuery,
} as const;

export function useNotificationsQuery(filter: string, enabled: boolean) {
  return useQuery({
    queryKey: ['notifications', filter],
    enabled,
    queryFn: () => socialService.getNotifications(filter),
    ...STABLE_REALTIME_OPTIONS,
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  const dispatch = useAppDispatch();
  return useMutation({
    mutationFn: () => socialService.markAllNotificationsRead(),
    onSuccess: () => {
      dispatch(setUnreadNotificationsCount(0));
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useBookmarksQuery(filter: string, enabled: boolean) {
  return useQuery({
    queryKey: ['bookmarks', filter],
    enabled,
    queryFn: () => socialService.getBookmarks(filter),
    ...STABLE_REALTIME_OPTIONS,
  });
}

export function useCommunitiesQuery(tab: string) {
  return useQuery({
    queryKey: ['communities', tab],
    queryFn: () => socialService.getCommunities(tab),
    ...STABLE_REALTIME_OPTIONS,
  });
}

export function useCreateCommunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: socialService.createCommunity,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['communities'] }),
  });
}

export function useConversationsQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['conversations'],
    enabled,
    queryFn: () => socialService.getConversations(),
    ...STABLE_REALTIME_OPTIONS,
  });
}

export function useMessagesQuery(conversationId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['messages', conversationId],
    enabled: enabled && Boolean(conversationId),
    queryFn: () => socialService.getMessages(conversationId as string),
    ...STABLE_REALTIME_OPTIONS,
  });
}

export function useSendMessage(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content: string) =>
      socialService.sendMessage(conversationId as string, content),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['messages', conversationId] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}

export function usePublicProfileQuery(username: string) {
  return useQuery({
    queryKey: ['profile', username],
    queryFn: () => socialService.getPublicProfile(username),
    retry: false,
  });
}

export function usePostDetailQuery(id: string) {
  return useQuery({
    queryKey: ['post', id],
    queryFn: () => socialService.getPost(id),
    retry: false,
  });
}

export function usePostRepliesQuery(id: string) {
  return useQuery({
    queryKey: ['post-replies', id],
    queryFn: () => socialService.getPostReplies(id),
    retry: false,
  });
}
