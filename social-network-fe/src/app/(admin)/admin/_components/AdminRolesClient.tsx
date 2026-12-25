'use client';

import { ShieldCheck } from 'lucide-react';
import { Badge, Card, EmptyState, Skeleton } from '@/components/ui';
import { useAdminRolesQuery } from '@/hooks/queries/useAdminQueries';

export function AdminRolesClient() {
  const { data: roles = [], isLoading } = useAdminRolesQuery();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Phân quyền RBAC</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">Quản lý vai trò và tập quyền truy cập nội bộ (SUPER_ADMIN, ADMIN, MODERATOR, USER).</p>
      </div>
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2"><Skeleton className="h-32 rounded-2xl" /><Skeleton className="h-32 rounded-2xl" /></div>
      ) : roles.length === 0 ? (
        <Card className="rounded-2xl p-8"><EmptyState icon={<ShieldCheck className="h-10 w-10 text-[var(--accent-primary)]" />} title="Chưa có dữ liệu Role" description="Danh sách vai trò và quyền sẽ đồng bộ từ /api/v1/admin/roles ở Phase 2." /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {roles.map((role) => (
            <Card key={role.id} className="space-y-3 rounded-2xl">
              <div className="flex items-center justify-between"><h2 className="font-bold">{role.name}</h2>{role.isAdmin && <Badge variant="warning">Admin</Badge>}</div>
              <div className="flex flex-wrap gap-1.5">{(role.permissions ?? []).map((p) => <Badge key={p.id} variant="default">{p.name}</Badge>)}</div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
