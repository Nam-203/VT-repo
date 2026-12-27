'use client';

import * as React from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { ApiError } from '@/lib/http/api-error';
import { socialService, type ReelItem } from '@/services/social.service';

export function useReels(containerRef: React.RefObject<HTMLDivElement | null>) {
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialId = searchParams.get('id');
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? user?.userId ?? null;

  const initialScrolledRef = React.useRef(false);
  const viewedRef = React.useRef<Set<string>>(new Set());

  const [activeIndex, setActiveIndex] = React.useState(0);
  const [muted, setMuted] = React.useState(true);
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [commentsOpen, setCommentsOpen] = React.useState(false);
  const [commentText, setCommentText] = React.useState('');
  const [uploading, setUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState(0);

  const reelsQuery = useInfiniteQuery({
    queryKey: ['reels', 'feed'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => socialService.getReels(pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const reels = React.useMemo(() => {
    const flat = reelsQuery.data?.pages.flatMap((p) => p.items) ?? [];
    const seen = new Set<string>();
    return flat.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [reelsQuery.data]);

  const safeIndex = reels.length > 0 ? Math.min(Math.max(0, activeIndex), reels.length - 1) : 0;
  const activeReel: ReelItem | null = reels[safeIndex] ?? null;

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = reelsQuery;

  const scrollToIndex = React.useCallback(
    (idx: number) => {
      const container = containerRef.current;
      if (!container) return;
      const clamped = Math.min(Math.max(0, idx), Math.max(0, reels.length - 1));
      const slide = container.querySelector<HTMLElement>(`[data-reel-index="${clamped}"]`);
      if (slide) {
        slide.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [containerRef, reels.length]
  );

  // Scroll to ?id= reel once after initial load
  React.useEffect(() => {
    if (!initialId || initialScrolledRef.current || reels.length === 0) return;
    const idx = reels.findIndex((r) => r.id === initialId);
    if (idx < 0) return;
    initialScrolledRef.current = true;
    const container = containerRef.current;
    const slide = container?.querySelector<HTMLElement>(`[data-reel-index="${idx}"]`);
    if (slide) {
      slide.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }, [containerRef, initialId, reels]);

  // Prefetch next page smoothly before user reaches the bottom
  React.useEffect(() => {
    if (
      reels.length > 0 &&
      safeIndex >= reels.length - 3 &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      void fetchNextPage();
    }
  }, [safeIndex, reels.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Keyboard navigation (ArrowUp/ArrowDown/PageUp/PageDown)
  React.useEffect(() => {
    if (uploadOpen || commentsOpen || reels.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        scrollToIndex(safeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToIndex(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [uploadOpen, commentsOpen, reels.length, safeIndex, scrollToIndex]);

  // Record view once per reel when it becomes active
  React.useEffect(() => {
    if (!activeReel || viewedRef.current.has(activeReel.id)) return;
    viewedRef.current.add(activeReel.id);
    void socialService.recordReelView(activeReel.id).catch(() => undefined);
  }, [activeReel]);

  const commentsQuery = useQuery({
    queryKey: ['reels', 'comments', activeReel?.id],
    enabled: commentsOpen && Boolean(activeReel?.id),
    queryFn: () => socialService.getReelComments(activeReel!.id).catch(() => []),
  });

  const toggleLike = useMutation({
    mutationFn: (reel: ReelItem) => socialService.toggleReelLike(reel.id, reel.isLiked),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reels'] }),
    onError: () => toast.info('Hãy đăng nhập để thả tim Reels'),
  });

  const toggleBookmark = useMutation({
    mutationFn: (reel: ReelItem) =>
      socialService.toggleReelBookmark(reel.id, reel.isBookmarked),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reels'] });
      qc.invalidateQueries({ queryKey: ['bookmarks'] });
    },
    onError: () => toast.info('Hãy đăng nhập để lưu Reels'),
  });

  const deleteReel = useMutation({
    mutationFn: (reelId: string) => socialService.deleteReel(reelId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reels'] });
      qc.invalidateQueries({ queryKey: ['user-reels'] });
      qc.invalidateQueries({ queryKey: ['bookmarks'] });
      toast.success('Đã xóa video Reels');
    },
    onError: (err) =>
      toast.error(
        'Chưa thể xóa video Reels',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.'
      ),
  });

  const postComment = useMutation({
    mutationFn: (content: string) =>
      socialService.createReelComment(activeReel!.id, content),
    onSuccess: () => {
      setCommentText('');
      qc.invalidateQueries({ queryKey: ['reels', 'comments', activeReel?.id] });
      qc.invalidateQueries({ queryKey: ['reels', 'feed'] });
      toast.success('Đã gửi bình luận');
    },
    onError: (err) =>
      toast.error(
        'Chưa thể bình luận',
        err instanceof ApiError ? err.message : 'Vui lòng đăng nhập và thử lại.'
      ),
  });

  const uploadReel = async (file: File, caption: string, durationSeconds: number) => {
    if (!isAuthenticated) {
      router.push('/login');
      return false;
    }
    setUploading(true);
    setUploadProgress(0);
    try {
      const mediaRes = await socialService.uploadMedia(file, 'REEL', setUploadProgress);
      const assetId = mediaRes.data?.assetId ?? mediaRes.data?.id;
      if (!assetId) throw new Error('Không nhận được mã video đã tải lên');
      await socialService.createReel({
        mediaAssetId: assetId,
        caption: caption.trim(),
        durationSeconds,
      });
      await qc.invalidateQueries({ queryKey: ['reels'] });
      setActiveIndex(0);
      setTimeout(() => scrollToIndex(0), 50);
      setUploadOpen(false);
      toast.success('Đã đăng video Reels');
      return true;
    } catch (err) {
      toast.error(
        'Tải video Reels thất bại',
        err instanceof ApiError
          ? err.message
          : 'Vui lòng kiểm tra định dạng (MP4/WebM/MOV) và dung lượng (<=150MB).'
      );
      return false;
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  return {
    reels,
    activeReel,
    safeIndex,
    setActiveIndex,
    scrollToIndex,
    hasNextPage,
    isFetchingNextPage,
    isLoading: reelsQuery.isLoading,
    isError: reelsQuery.isError,
    refetchReels: () => void reelsQuery.refetch(),
    muted,
    setMuted,
    uploadOpen,
    setUploadOpen,
    commentsOpen,
    setCommentsOpen,
    commentText,
    setCommentText,
    comments: commentsQuery.data ?? [],
    uploading,
    uploadProgress,
    currentUserId,
    toggleLike,
    toggleBookmark,
    deleteReel,
    postComment,
    uploadReel,
    goPrev: () => scrollToIndex(safeIndex - 1),
    goNext: () => scrollToIndex(safeIndex + 1),
  };
}
