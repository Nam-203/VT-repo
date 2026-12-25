'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { socialService, type PostDetail } from '@/services/social.service';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';

export function usePostInteractions(
  post: PostDetail,
  onDeleted?: (postId: string) => void
) {
  const qc = useQueryClient();
  const toast = useToast();
  const [cwRevealed, setCwRevealed] = React.useState(!post.contentWarning);
  const [liked, setLiked] = React.useState(Boolean(post.isLiked));
  const [likesCount, setLikesCount] = React.useState(post.likesCount ?? 0);
  const [reposted, setReposted] = React.useState(Boolean(post.isReposted));
  const [repostsCount, setRepostsCount] = React.useState(post.repostsCount ?? 0);
  const [bookmarked, setBookmarked] = React.useState(Boolean(post.isBookmarked));
  const [poll, setPoll] = React.useState(post.poll ?? null);
  const [reportOpen, setReportOpen] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [editDraft, setEditDraft] = React.useState(post.content);
  const [savingEdit, setSavingEdit] = React.useState(false);

  const handleToggleLike = async () => {
    const prevLiked = liked;
    const prevCount = likesCount;
    setLiked(!prevLiked);
    setLikesCount(prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1);
    try {
      await socialService.toggleLike(post.id, prevLiked);
    } catch (err) {
      setLiked(prevLiked);
      setLikesCount(prevCount);
      toast.error('Chưa thể thích bài viết', err instanceof ApiError ? err.message : undefined);
    }
  };

  const handleToggleRepost = async () => {
    const prev = reposted;
    const prevCount = repostsCount;
    setReposted(!prev);
    setRepostsCount(prev ? Math.max(0, prevCount - 1) : prevCount + 1);
    try {
      await socialService.toggleRepost(post.id, prev);
    } catch (err) {
      setReposted(prev);
      setRepostsCount(prevCount);
      toast.error('Chưa thể đăng lại', err instanceof ApiError ? err.message : undefined);
    }
  };

  const handleToggleBookmark = async () => {
    const prev = bookmarked;
    setBookmarked(!prev);
    try {
      await socialService.toggleBookmark(post.id, prev);
      qc.invalidateQueries({ queryKey: ['bookmarks'] });
      toast.success(prev ? 'Đã bỏ lưu bài viết' : 'Đã lưu bài viết');
    } catch (err) {
      setBookmarked(prev);
      toast.error('Chưa thể lưu bài viết', err instanceof ApiError ? err.message : undefined);
    }
  };

  const handleVote = async (optionId: string) => {
    if (!poll) return;
    const prevPoll = poll;
    const updatedOptions = poll.options.map((opt) =>
      opt.id === optionId
        ? { ...opt, votesCount: opt.votesCount + 1, voted: true }
        : opt
    );
    setPoll({ ...poll, options: updatedOptions, totalVotes: poll.totalVotes + 1 });
    try {
      await socialService.votePoll(post.id, optionId);
    } catch (err) {
      setPoll(prevPoll);
      toast.error('Chưa thể bình chọn', err instanceof ApiError ? err.message : undefined);
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/post/${post.id}`;
    await navigator.clipboard.writeText(url).catch(() => undefined);
    toast.success('Đã sao chép liên kết bài viết');
  };

  const handleDelete = async () => {
    try {
      await socialService.deletePost(post.id);
      toast.success('Đã xóa bài viết');
      onDeleted?.(post.id);
    } catch (err) {
      toast.error('Chưa thể xóa bài viết', err instanceof ApiError ? err.message : undefined);
    }
  };

  const handleSaveEdit = async () => {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    setSavingEdit(true);
    try {
      await socialService.updatePost(post.id, trimmed);
      setEditing(false);
      qc.invalidateQueries({ queryKey: ['feed'] });
      qc.invalidateQueries({ queryKey: ['post', post.id] });
      qc.invalidateQueries({ queryKey: ['user-posts'] });
      toast.success('Đã cập nhật bài viết');
    } catch (err) {
      toast.error('Chưa thể sửa bài viết', err instanceof ApiError ? err.message : undefined);
    } finally {
      setSavingEdit(false);
    }
  };

  return {
    cwRevealed,
    setCwRevealed,
    liked,
    likesCount,
    reposted,
    repostsCount,
    bookmarked,
    poll,
    reportOpen,
    setReportOpen,
    editing,
    setEditing,
    editDraft,
    setEditDraft,
    savingEdit,
    handleSaveEdit,
    handleToggleLike,
    handleToggleRepost,
    handleToggleBookmark,
    handleVote,
    handleShare,
    handleDelete,
  };
}
