'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authService } from '@/services/auth.service';
import { isUiReviewMode } from '@/lib/env';
import { ApiError } from '@/lib/http/api-error';
import { ensureFreshSession, readSessionExp } from '@/lib/http/axios-client';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearAuth, setAuth, type AuthUserProfile } from '@/store/slices/auth.slice';

export type { AuthUserProfile };

const UI_REVIEW_PROFILE: AuthUserProfile = {
  id: 'ui-review-user',
  userId: 'ui-review-user',
  email: 'review@vongtron.local',
  username: 'ui_review',
  displayName: 'Tài khoản Xem trước UI',
  name: 'Tài khoản Xem trước UI',
  bio: 'Phiên tạm chỉ bật ở local development khi NEXT_PUBLIC_UI_REVIEW_MODE=true.',
  location: 'TP. Hồ Chí Minh',
  isPrivate: false,
  isTwoFactorEnabled: false,
  followersCount: 0,
  followingCount: 0,
  postsCount: 0,
  roles: [{ name: 'SUPER_ADMIN', isAdmin: true }],
};

const emptySubscribe = () => () => undefined;

export function useAuth() {
  const dispatch = useAppDispatch();
  const authState = useAppSelector((s) => s.auth);
  const hydrated = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const query = useQuery<AuthUserProfile | null>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        const res = await authService.getMe();
        return res.data ?? (isUiReviewMode ? UI_REVIEW_PROFILE : null);
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 401) {
          return isUiReviewMode ? UI_REVIEW_PROFILE : null;
        }
        // Preserve current authenticated session on transient errors (429 / 5xx / network)
        if (isUiReviewMode) return UI_REVIEW_PROFILE;
        throw err;
      }
    },
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  React.useEffect(() => {
    if (query.isLoading) return;
    if (query.isSuccess) {
      if (query.data) {
        dispatch(setAuth({ user: query.data }));
      } else {
        dispatch(clearAuth());
      }
    }
    // Never clearAuth() on query.isError (e.g. transient 429 or network hiccup)
  }, [dispatch, query.data, query.isLoading, query.isSuccess]);

  const user = query.isSuccess ? (query.data ?? null) : authState.user;
  const isAuthenticated = Boolean(user);

  // Proactive background keep-alive: refresh ~60s before accessToken expiry
  React.useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined') return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = () => {
      if (timer) clearTimeout(timer);
      const expMs = readSessionExp();
      if (!expMs) return;
      const delay = Math.max(5_000, expMs - Date.now() - 60_000);
      timer = setTimeout(() => {
        if (document.visibilityState === 'visible') {
          ensureFreshSession(65_000).finally(schedule);
        }
      }, delay);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        ensureFreshSession(60_000).finally(schedule);
      }
    };

    schedule();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isAuthenticated]);

  if (!hydrated) {
    return {
      user: null,
      isAuthenticated: false,
      isLoading: true,
      refetch: query.refetch,
    };
  }

  return {
    user,
    isAuthenticated,
    isLoading: query.isLoading && !authState.user,
    refetch: query.refetch,
  };
}

export function useLogout() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => authService.logout(),
    onSettled: () => {
      dispatch(clearAuth());
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.invalidateQueries();
    },
  });
}
