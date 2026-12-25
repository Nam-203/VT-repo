'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Check, ShieldAlert, UserCheck, X } from 'lucide-react';
import { Avatar, Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { ApiError } from '@/lib/http/api-error';
import { socialService, type CommunityMemberRow } from '@/services/social.service';

interface CommunityModerationPanelProps {
  slug: string;
  viewerRole: 'OWNER' | 'MODERATOR';
  members: CommunityMemberRow[];
  membersLoading: boolean;
}

export function CommunityModerationPanel({
  slug,
  viewerRole,
  members,
  membersLoading,
}: CommunityModerationPanelProps) {
  const qc = useQueryClient();
  const toast = useToast();
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const pendingQuery = useQuery({
    queryKey: ['community-pending', slug],
    queryFn: () => socialService.getCommunityPendingMembers(slug),
  });

  const refreshAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['community-pending', slug] }),
      qc.invalidateQueries({ queryKey: ['community-members', slug] }),
      qc.invalidateQueries({ queryKey: ['community', slug] }),
    ]);
  };

  const handleReview = async (userId: string, action: 'approve' | 'reject') => {
    setBusyId(userId);
    try {
      await socialService.reviewCommunityMember(slug, userId, action);
      await refreshAll();
      toast.success(action === 'approve' ? 'Đã duyệt thành viên' : 'Đã từ chối yêu cầu');
    } catch (err) {
      toast.error('Thao tác thất bại', err instanceof ApiError ? err.message : 'Vui lòng thử lại.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRoleToggle = async (member: CommunityMemberRow) => {
    const nextRole = member.role === 'MODERATOR' ? 'MEMBER' : 'MODERATOR';
    setBusyId(member.userId);
    try {
      await socialService.updateCommunityMemberRole(slug, member.userId, nextRole);
      await refreshAll();
      toast.success(
        nextRole === 'MODERATOR' ? 'Đã thăng cấp lên Moderator' : 'Đã hạ cấp về Thành viên'
      );
    } catch (err) {
      toast.error('Không thể đổi vai trò', err instanceof ApiError ? err.message : 'Vui lòng thử lại.');
    } finally {
      setBusyId(null);
    }
  };

  const handleBan = async (member: CommunityMemberRow) => {
    setBusyId(member.userId);
    try {
      await socialService.setCommunityMemberBan(slug, member.userId, true);
      await refreshAll();
      toast.success(`Đã cấm @${member.username} khỏi cộng đồng`);
    } catch (err) {
      toast.error('Không thể cấm thành viên', err instanceof ApiError ? err.message : 'Vui lòng thử lại.');
    } finally {
      setBusyId(null);
    }
  };

  const manageableMembers = members.filter((m) => m.role !== 'OWNER');
  const pending = pendingQuery.data ?? [];

  return (
    <div className="space-y-4">
      <Card className="space-y-3 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <UserCheck className="h-4 w-4 text-[var(--accent-primary)]" />
            Yêu cầu tham gia chờ duyệt ({pending.length})
          </h2>
        </div>
        {pendingQuery.isLoading ? (
          <div className="space-y-2"><Skeleton className="h-12 w-full" /></div>
        ) : pending.length === 0 ? (
          <EmptyState
            icon={<ShieldAlert className="h-8 w-8 text-[var(--text-muted)]" />}
            title="Không có yêu cầu chờ duyệt"
            description="Tất cả yêu cầu tham gia cộng đồng riêng tư đã được xử lý."
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {pending.map((req) => (
              <div key={req.userId} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <Avatar src={req.avatarUrl} name={req.displayName} size="sm" />
                  <div>
                    <p className="text-sm font-semibold">{req.displayName}</p>
                    <p className="text-xs text-[var(--text-muted)]">@{req.username}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    loading={busyId === req.userId}
                    onClick={() => void handleReview(req.userId, 'approve')}
                  >
                    <Check className="h-3.5 w-3.5" /> Duyệt
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === req.userId}
                    onClick={() => void handleReview(req.userId, 'reject')}
                  >
                    <X className="h-3.5 w-3.5" /> Từ chối
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3 rounded-2xl p-4">
        <h2 className="text-sm font-bold">Quản lý thành viên ({manageableMembers.length})</h2>
        {membersLoading ? (
          <div className="space-y-2"><Skeleton className="h-12 w-full" /></div>
        ) : manageableMembers.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">Chưa có thành viên nào khác để quản lý.</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {manageableMembers.map((m) => {
              const canBan = viewerRole === 'OWNER' || m.role !== 'MODERATOR';
              return (
                <div key={m.userId} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <Avatar src={m.avatarUrl} name={m.displayName} size="sm" />
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold">{m.displayName}</p>
                        <Badge variant={m.role === 'MODERATOR' ? 'info' : 'default'}>{m.role}</Badge>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">@{m.username}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {viewerRole === 'OWNER' && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busyId === m.userId}
                        onClick={() => void handleRoleToggle(m)}
                      >
                        {m.role === 'MODERATOR' ? 'Hạ về Member' : 'Cấp Moderator'}
                      </Button>
                    )}
                    {canBan && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busyId === m.userId}
                        onClick={() => void handleBan(m)}
                      >
                        <Ban className="h-3.5 w-3.5" /> Cấm
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
