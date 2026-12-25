import { apiRequest } from '@/lib/http/axios-client';

export interface AdminOverviewStats {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  bannedUsers: number;
  activeSessions: number;
}

export interface AdminHealthStatus {
  status: string;
  service: string;
  uptimeSeconds: number;
  dependencies?: Array<{
    name: string;
    status: string;
    responseTimeMs?: number;
  }>;
}

export interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  accountStatus: string;
  roles?: Array<{ name: string }>;
  createdAt: string;
}

export interface RoleRow {
  id: string;
  name: string;
  isAdmin?: boolean;
  permissions?: Array<{ id: string; name: string }>;
}

export interface ReportItem {
  id: string;
  targetType: string;
  targetId: string;
  reasonCode: string;
  description?: string;
  status: string;
  resolutionNote?: string | null;
  createdAt: string;
}

export interface AppealItem {
  id: string;
  reportId: string;
  appellantId: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedBy?: string | null;
  reviewNote?: string | null;
  createdAt: string;
}

export interface AuditLogRow {
  _id: string;
  actorId: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  reason?: string | null;
  createdAt: string;
}

function unwrapList<T>(data: T[] | { items?: T[] } | undefined): T[] {
  if (Array.isArray(data)) return data;
  return data?.items ?? [];
}

export const adminService = {
  getOverview: async () =>
    (await apiRequest<AdminOverviewStats>('/admin/overview', { method: 'GET' })).data,

  getHealth: async () =>
    (await apiRequest<AdminHealthStatus>('/health', { method: 'GET' })).data,

  getSettings: async () =>
    (
      await apiRequest<Record<string, unknown> | Array<{ key: string; value: unknown }>>(
        '/admin/settings',
        { method: 'GET' }
      )
    ).data,

  getUsers: async (params: { q?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params.q?.trim()) qs.set('q', params.q.trim());
    if (params.status && params.status !== 'ALL') qs.set('status', params.status);
    return unwrapList(
      (
        await apiRequest<AdminUserRow[] | { items: AdminUserRow[] }>(
          `/admin/users?${qs.toString()}`
        )
      ).data
    );
  },

  performUserAction: (
    userId: string,
    action: 'suspend' | 'ban' | 'restore' | 'revoke-sessions',
    payload: { reason: string; until?: string }
  ) =>
    apiRequest(`/admin/users/${userId}/${action}`, {
      method: 'POST',
      data: payload,
    }),

  getRoles: async () =>
    unwrapList((await apiRequest<RoleRow[]>('/admin/roles')).data),

  getReports: async (status: string) =>
    unwrapList(
      (
        await apiRequest<ReportItem[] | { items: ReportItem[] }>(
          `/admin/reports?status=${status}`
        )
      ).data
    ),

  resolveReport: (
    reportId: string,
    payload: { resolution: 'RESOLVED' | 'DISMISSED'; note: string }
  ) =>
    apiRequest(`/admin/reports/${encodeURIComponent(reportId)}/resolve`, {
      method: 'POST',
      data: payload,
    }),

  getAppeals: async (status?: string) => {
    const qs = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    return unwrapList(
      (await apiRequest<AppealItem[] | { items: AppealItem[] }>(`/admin/appeals${qs}`)).data
    );
  },

  resolveAppeal: (
    appealId: string,
    payload: { status: 'APPROVED' | 'REJECTED'; note: string }
  ) =>
    apiRequest(`/admin/appeals/${encodeURIComponent(appealId)}/resolve`, {
      method: 'POST',
      data: payload,
    }),

  updateSettings: (payload: Record<string, unknown>) =>
    apiRequest('/admin/settings', { method: 'PATCH', data: payload }),

  getAuditLogs: async (action?: string) => {
    const qs = action?.trim() ? `?action=${encodeURIComponent(action.trim())}` : '';
    return unwrapList(
      (
        await apiRequest<AuditLogRow[] | { items: AuditLogRow[] }>(
          `/admin/audit-logs${qs}`
        )
      ).data
    );
  },
};
