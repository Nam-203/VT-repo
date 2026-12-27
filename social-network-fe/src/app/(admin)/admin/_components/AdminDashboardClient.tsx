'use client';

import { Activity, FileText, Settings, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { Badge, Card, Skeleton } from '@/components/ui';
import { CardHoverEffect, type HoverCardItem } from '@/components/aceternity';
import { useAdminHealthQuery, useAdminOverviewQuery } from '@/hooks/queries/useAdminQueries';

const adminModules: HoverCardItem[] = [
  { id: 'users', title: 'Quản lý tài khoản', description: 'Tìm kiếm, khóa tạm, đình chỉ, khóa vĩnh viễn và thu hồi phiên 0 giây.', icon: <Users className="h-5 w-5 text-[var(--accent-primary)]" />, badge: 'Hoạt động', href: '/admin/users' },
  { id: 'roles', title: 'Phân quyền RBAC', description: 'Quản lý vai trò & quyền cho Super Admin, Admin, Member.', icon: <ShieldCheck className="h-5 w-5 text-[var(--accent-secondary)]" />, badge: 'Hoạt động', href: '/admin/roles' },
  { id: 'settings', title: 'Cấu hình động', description: 'Điều chỉnh tham số vận hành (giới hạn bài viết, Reels, nhóm chat/gọi).', icon: <Settings className="h-5 w-5 text-[var(--accent-primary)]" />, badge: 'Hoạt động', href: '/admin/settings' },
  { id: 'audit-logs', title: 'Nhật ký kiểm toán', description: 'Lưu vết bất biến toàn bộ hành động quản trị có thời hạn tự dọn.', icon: <FileText className="h-5 w-5 text-[var(--text-secondary)]" />, badge: 'Hoạt động', href: '/admin/audit-logs' },
  { id: 'reports', title: 'Báo cáo & Khiếu nại', description: 'Hàng đợi xử lý báo cáo người dùng, bài viết, Reels, cộng đồng và khiếu nại.', icon: <ShieldAlert className="h-5 w-5 text-[var(--danger)]" />, badge: 'Hoạt động', href: '/admin/reports' },
  { id: 'health', title: 'Sức khỏe hệ thống', description: 'Giám sát auth-service, social-service, realtime-service và worker-service.', icon: <Activity className="h-5 w-5 text-[var(--success)]" />, badge: 'Hoạt động' },
];

export function AdminDashboardClient() {
  const overviewQuery = useAdminOverviewQuery();
  const healthQuery = useAdminHealthQuery();
  const stats = overviewQuery.data;
  const deps = healthQuery.data?.dependencies ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Trung tâm điều hành</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">Khu vực quản trị bảo vệ bởi RBAC & Audit Logs.</p>
      </div>

      {overviewQuery.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : stats ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-2xl p-4">
            <p className="text-xs text-[var(--text-muted)]">Tổng người dùng</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{stats.totalUsers}</p>
          </Card>
          <Card className="rounded-2xl p-4">
            <p className="text-xs text-[var(--text-muted)]">Đang hoạt động</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--success)]">{stats.activeUsers}</p>
          </Card>
          <Card className="rounded-2xl p-4">
            <p className="text-xs text-[var(--text-muted)]">Đình chỉ / Khóa</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--danger)]">{stats.suspendedUsers + stats.bannedUsers}</p>
          </Card>
          <Card className="rounded-2xl p-4">
            <p className="text-xs text-[var(--text-muted)]">Phiên hoạt động</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--accent-primary)]">{stats.activeSessions}</p>
          </Card>
        </div>
      ) : null}

      {deps.length > 0 && (
        <Card className="flex flex-wrap items-center gap-2.5 rounded-2xl p-4">
          <span className="mr-2 text-xs font-semibold text-[var(--text-secondary)]">Trạng thái dịch vụ:</span>
          {deps.map((dep) => (
            <Badge key={dep.name} variant={dep.status === 'up' ? 'success' : 'danger'}>
              {dep.name}: {dep.status}{dep.responseTimeMs != null ? ` (${dep.responseTimeMs}ms)` : ''}
            </Badge>
          ))}
        </Card>
      )}

      <CardHoverEffect items={adminModules} layoutId="admin-module-cards" className="sm:grid-cols-2 lg:grid-cols-3" />
    </div>
  );
}
