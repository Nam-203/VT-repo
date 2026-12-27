'use client';

import * as React from 'react';
import { Ban, RefreshCw, Search, ShieldOff, UserCheck } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input, Modal, Select, Skeleton } from '@/components/ui';
import { useAdminUserAction, useAdminUsersQuery } from '@/hooks/queries/useAdminQueries';
import { useAuth } from '@/hooks/useAuth';
import type { AdminUserRow } from '@/services/admin.service';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';

const STATUS_BADGE: Record<string, 'success' | 'warning' | 'danger' | 'default'> = {
  ACTIVE: 'success',
  SUSPENDED: 'warning',
  LOCKED_TEMP: 'warning',
  BANNED: 'danger',
  PENDING_VERIFY: 'default',
};

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Hoạt động',
  SUSPENDED: 'Đình chỉ',
  LOCKED_TEMP: 'Khóa tạm',
  BANNED: 'Đã khóa',
  PENDING_VERIFY: 'Chờ xác minh',
};

export function AdminUsersClient() {
  const toast = useToast();
  const { user: currentAdmin } = useAuth();
  const currentAdminId = currentAdmin?.id ?? currentAdmin?.userId ?? null;
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [actionTarget, setActionTarget] = React.useState<{
    user: AdminUserRow;
    action: 'suspend' | 'ban' | 'restore' | 'revoke-sessions';
  } | null>(null);
  const [reason, setReason] = React.useState('');
  const [until, setUntil] = React.useState('');

  const { data: users = [], isLoading } = useAdminUsersQuery(search, statusFilter);
  const userAction = useAdminUserAction();

  const handleConfirmAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTarget) return;
    userAction.mutate(
      { userId: actionTarget.user.id, action: actionTarget.action, reason: reason.trim(), ...(actionTarget.action === 'suspend' && until ? { until } : {}) },
      {
        onSuccess: () => {
          toast.success('Đã thực thi thao tác quản trị');
          setActionTarget(null);
          setReason('');
          setUntil('');
        },
        onError: (err) => toast.error('Không thể thực thi', err instanceof ApiError ? err.message : 'Vui lòng kiểm tra quyền và thử lại.'),
      }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Quản lý tài khoản</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">Tìm kiếm, đình chỉ, khóa vĩnh viễn, khôi phục và thu hồi phiên đăng nhập tức thời (0s Redis).</p>
      </div>
      <Card className="flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input id="admin-users-search" name="q" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo email, tên hoặc @username..." className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 pl-9 pr-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none" />
        </div>
        <Select
          className="w-full sm:w-56"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'ALL', label: 'Tất cả trạng thái' },
            { value: 'ACTIVE', label: 'Đang hoạt động' },
            { value: 'PENDING_VERIFY', label: 'Chờ xác minh' },
            { value: 'LOCKED_TEMP', label: 'Khóa tạm' },
            { value: 'SUSPENDED', label: 'Đình chỉ' },
            { value: 'BANNED', label: 'Bị khóa vĩnh viễn' },
          ]}
        />
      </Card>
      <Card className="overflow-hidden rounded-2xl p-0">
        {isLoading ? (
          <div className="space-y-3 p-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
        ) : users.length === 0 ? (
          <div className="p-8"><EmptyState title="Chưa có dữ liệu tài khoản" description="Thử đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 text-xs uppercase text-[var(--text-muted)]">
                <tr><th className="px-4 py-3">Tài khoản</th><th className="px-4 py-3">Trạng thái</th><th className="px-4 py-3">Vai trò</th><th className="px-4 py-3 text-right">Hành động</th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {users.map((u) => {
                  const isSelf = Boolean(currentAdminId && u.id === currentAdminId);
                  return (
                  <tr key={u.id} className="hover:bg-[var(--bg-surface-muted)]/40">
                    <td className="px-4 py-3"><div className="font-semibold">{u.name}</div><div className="text-xs text-[var(--text-muted)]">{u.email}</div></td>
                    <td className="px-4 py-3"><Badge variant={STATUS_BADGE[u.accountStatus] ?? 'default'}>{STATUS_LABEL[u.accountStatus] ?? u.accountStatus}</Badge></td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{u.roles?.map((r) => r.name).join(', ') || 'Member'}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="ghost" title="Thu hồi mọi phiên" aria-label="Thu hồi mọi phiên" onClick={() => setActionTarget({ user: u, action: 'revoke-sessions' })}><RefreshCw className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" variant="outline" disabled={isSelf} onClick={() => setActionTarget({ user: u, action: 'suspend' })}><ShieldOff className="h-3.5 w-3.5" /> Đình chỉ</Button>
                        {u.accountStatus === 'BANNED' || u.accountStatus === 'SUSPENDED' ? (
                          <Button size="sm" variant="secondary" disabled={isSelf} onClick={() => setActionTarget({ user: u, action: 'restore' })}><UserCheck className="h-3.5 w-3.5" /> Mở khóa</Button>
                        ) : (
                          <Button size="sm" variant="danger" disabled={isSelf} onClick={() => setActionTarget({ user: u, action: 'ban' })}><Ban className="h-3.5 w-3.5" /> Khóa</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Modal open={Boolean(actionTarget)} onClose={() => setActionTarget(null)} title={`Xác nhận: ${actionTarget?.action?.toUpperCase() ?? ''}`} description={actionTarget ? `Tài khoản mục tiêu: ${actionTarget.user.email}` : undefined}>
        <form onSubmit={handleConfirmAction} className="space-y-4">
          {actionTarget?.action === 'suspend' && <Input label="Thời hạn đình chỉ đến ngày" type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} />}
          <div className="space-y-1.5">
            <label htmlFor="admin-action-reason" className="block text-sm font-medium">Lý do bắt buộc (ghi vào nhật ký kiểm toán)</label>
            <textarea id="admin-action-reason" name="reason" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Mô tả rõ vi phạm hoặc lý do xử lý..." className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setActionTarget(null)}>Hủy</Button>
            <Button variant={actionTarget?.action === 'ban' ? 'danger' : 'primary'} type="submit" loading={userAction.isPending}>Xác nhận thực thi</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
