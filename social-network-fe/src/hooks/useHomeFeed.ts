'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { socialService } from '@/services/social.service';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';
import type { PublicSystemSettings } from '@/types/contracts';

export type ComposerMode = 'post' | 'reel' | 'poll';
export type FeedFilter = 'all' | 'following' | 'reels' | 'communities';

export interface SelectedMediaItem {
  file: File;
  previewUrl: string;
  kind: 'IMAGE' | 'VIDEO';
}

export function useHomeFeed(config: PublicSystemSettings) {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { user, isAuthenticated } = useAuth();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const videoInputRef = React.useRef<HTMLInputElement | null>(null);

  const [composerMode, setComposerMode] = React.useState<ComposerMode>('post');
  const [filter, setFilter] = React.useState<FeedFilter>('all');
  const [draft, setDraft] = React.useState('');
  const [contentWarning, setContentWarning] = React.useState('');
  const [cwOpen, setCwOpen] = React.useState(false);
  const [pollOptions, setPollOptions] = React.useState<string[]>(['', '']);
  const [selectedMedia, setSelectedMedia] = React.useState<SelectedMediaItem[]>([]);
  const [uploading, setUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState<number | null>(null);
  const mediaRef = React.useRef<SelectedMediaItem[]>([]);

  const maxLength = config['post.max_length'];
  const maxImages = config['post.max_images'];
  const maxImageMb = config['media.image_max_size_mb'];
  const maxVideoMb = config['reel.max_size_mb'];
  const remaining = maxLength - draft.length;
  const currentUserId = user?.id ?? user?.userId ?? null;

  React.useEffect(() => {
    mediaRef.current = selectedMedia;
  }, [selectedMedia]);

  React.useEffect(() => {
    return () => {
      mediaRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  const feedTab =
    filter === 'following'
      ? 'following'
      : filter === 'communities'
        ? 'communities'
        : 'for-you';

  const feedQuery = useInfiniteQuery({
    queryKey: ['feed', feedTab],
    enabled: filter !== 'reels' && (filter !== 'following' || isAuthenticated),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => socialService.getFeed(feedTab, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const reelsPreviewQuery = useQuery({
    queryKey: ['reels', 'preview'],
    enabled: filter === 'reels',
    queryFn: () => socialService.getReels(),
  });

  const clearSelectedMedia = () => {
    mediaRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setSelectedMedia([]);
  };

  const createPostMutation = useMutation({
    mutationFn: socialService.createPost,
    onSuccess: () => {
      setDraft('');
      setContentWarning('');
      setCwOpen(false);
      setPollOptions(['', '']);
      clearSelectedMedia();
      qc.invalidateQueries({ queryKey: ['feed'] });
      toast.success('Đã đăng bài viết');
    },
    onError: (err) => {
      toast.error(
        'Chưa thể đăng bài',
        err instanceof ApiError ? err.message : 'Vui lòng đăng nhập và thử lại.'
      );
    },
  });

  const appendFiles = (fileList: FileList | null, forcedKind?: 'IMAGE' | 'VIDEO') => {
    const incoming = Array.from(fileList ?? []);
    if (incoming.length === 0) return;
    const remainingSlots = Math.max(0, maxImages - selectedMedia.length);
    if (remainingSlots <= 0) {
      toast.info(`Tối đa ${maxImages} tệp đính kèm mỗi bài viết`);
      return;
    }

    const accepted: SelectedMediaItem[] = [];
    for (const file of incoming.slice(0, remainingSlots)) {
      const isVideo = forcedKind === 'VIDEO' || file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
      const limitMb = isVideo ? maxVideoMb : maxImageMb;
      if (file.size > limitMb * 1024 * 1024) {
        toast.error(
          'Tệp vượt quá giới hạn',
          `${file.name} lớn hơn ${limitMb}MB cho phép.`
        );
        continue;
      }
      accepted.push({
        file,
        previewUrl: URL.createObjectURL(file),
        kind: isVideo ? 'VIDEO' : 'IMAGE',
      });
    }
    if (accepted.length > 0) {
      setSelectedMedia((prev) => [...prev, ...accepted].slice(0, maxImages));
    }
  };

  const handleSelectImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    appendFiles(e.target.files, 'IMAGE');
    e.target.value = '';
  };

  const handleSelectVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    appendFiles(e.target.files, 'VIDEO');
    e.target.value = '';
  };

  const handleRemoveMedia = (index: number) => {
    setSelectedMedia((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (composerMode === 'reel') {
      router.push('/reels');
      return;
    }
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    const content = draft.trim();
    if (!content && selectedMedia.length === 0) {
      toast.info('Hãy nhập nội dung hoặc chọn ảnh/video trước khi đăng');
      return;
    }
    const validPoll =
      composerMode === 'poll'
        ? pollOptions.map((o) => o.trim()).filter(Boolean)
        : undefined;
    if (composerMode === 'poll' && (!validPoll || validPoll.length < 2)) {
      toast.info('Bình chọn cần tối thiểu 2 lựa chọn');
      return;
    }

    let mediaIds: string[] | undefined;
    if (selectedMedia.length > 0) {
      setUploading(true);
      setUploadProgress(0);
      try {
        const uploadedIds: string[] = [];
        for (let i = 0; i < selectedMedia.length; i += 1) {
          const item = selectedMedia[i];
          const res = await socialService.uploadMedia(item.file, 'POST', (pct) => {
            const overall = Math.round(((i * 100) + pct) / selectedMedia.length);
            setUploadProgress(overall);
          });
          const id = res.data?.assetId ?? res.data?.id;
          if (id) uploadedIds.push(id);
        }
        mediaIds = uploadedIds;
      } catch (err) {
        toast.error(
          'Tải tệp lên thất bại',
          err instanceof ApiError
            ? err.message
            : 'Vui lòng kiểm tra định dạng (JPG/PNG/WebP/MP4/WebM/MOV) và dung lượng.'
        );
        setUploading(false);
        setUploadProgress(null);
        return;
      }
      setUploading(false);
      setUploadProgress(null);
    }

    createPostMutation.mutate({
      content,
      contentWarning: cwOpen && contentWarning.trim() ? contentWarning.trim() : undefined,
      pollOptions: validPoll,
      mediaIds,
    });
  };

  const posts = feedQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return {
    user,
    isAuthenticated,
    currentUserId,
    composerMode,
    setComposerMode,
    filter,
    setFilter,
    draft,
    setDraft,
    contentWarning,
    setContentWarning,
    cwOpen,
    setCwOpen,
    pollOptions,
    setPollOptions,
    selectedMedia,
    uploadProgress,
    maxLength,
    maxImages,
    remaining,
    fileInputRef,
    videoInputRef,
    feedQuery,
    reelsPreview: reelsPreviewQuery.data?.items ?? [],
    reelsPreviewLoading: reelsPreviewQuery.isLoading,
    reelsPreviewError: reelsPreviewQuery.isError,
    refetchReelsPreview: () => void reelsPreviewQuery.refetch(),
    posts,
    createPostMutation: {
      ...createPostMutation,
      isPending: uploading || createPostMutation.isPending,
    },
    handleSelectImages,
    handleSelectVideo,
    handleRemoveMedia,
    handleSubmit,
    openReels: () => router.push('/reels'),
    invalidateFeed: () => qc.invalidateQueries({ queryKey: ['feed'] }),
  };
}
