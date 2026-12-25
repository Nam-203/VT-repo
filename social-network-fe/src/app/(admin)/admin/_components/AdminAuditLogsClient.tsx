'use client';

import * as React from 'react';
import { FileText } from 'lucide-react';
import { Badge, Card, EmptyState, Skeleton } from '@/components/ui';
import { useAdminAuditLogsQuery } from '@/hooks/queries/useAdminQueries';

export function AdminAuditLogsClient() {
  const [actionFilter, setActionFilter] = React.useState('');
  const { data: logs = [], isLoading } = useAdminAuditLogsQuery(actionFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Audit Logs bất biến</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">Lưu vết mọi thao tác quản trị trên MongoDB (chỉ ghi thêm, không sửa/xóa, TTL 365 ngày).</p>
      </div>
      <Card className="rounded-2xl p-4">
        <input value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} placeholder="Lọc theo mã hành động (vd: USER_BANNED, SYSTEM_SETTINGS_UPDATED)..." className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 px-3.5 text-sm focus:border-[var(--accent-primary)] focus:outline-none" />
      </Card>
      <Card className="overflow-hidden rounded-2xl p-0">
        {isLoading ? (
          <div className="space-y-3 p-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
        ) : logs.length === 0 ? (
          <div className="p-8"><EmptyState icon={<FileText className="h-10 w-10 text-[var(--text-muted)]" />} title="Chưa có bản ghi kiểm toán" description="Các thao tác ban, đình chỉ, sửa cấu hình sẽ tự động xuất hiện tại đây." /></div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {logs.map((log) => (
              <div key={log._id} className="flex flex-wrap items-start justify-between gap-2 p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2"><Badge variant="info">{log.action}</Badge><span className="font-mono text-xs text-[var(--text-muted)]">{log.targetType}:{log.targetId}</span></div>
                  {log.reason && <p className="text-sm text-[var(--text-secondary)]">{log.reason}</p>}
                </div>
                <span className="text-xs text-[var(--text-muted)]">{new Date(log.createdAt).toLocaleString('vi-VN')}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
