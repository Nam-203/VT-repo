'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/http/api-error';
import { adminService } from '@/services/admin.service';

function retryAdminQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && (error.statusCode === 401 || error.statusCode === 403)) {
    return false;
  }
  return failureCount < 1;
}

export function useAdminOverviewQuery() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => adminService.getOverview(),
    retry: retryAdminQuery,
    staleTime: 30_000,
  });
}

export function useAdminHealthQuery() {
  return useQuery({
    queryKey: ['admin', 'health'],
    queryFn: () => adminService.getHealth(),
    retry: false,
    staleTime: 30_000,
  });
}

export function useAdminSettingsQuery() {
  return useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminService.getSettings(),
    retry: retryAdminQuery,
  });
}

export function useAdminUsersQuery(q: string, status: string) {
  return useQuery({
    queryKey: ['admin', 'users', q, status],
    queryFn: () => adminService.getUsers({ q, status }),
    retry: retryAdminQuery,
  });
}

export function useAdminUserAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      userId: string;
      action: 'suspend' | 'ban' | 'restore' | 'revoke-sessions';
      reason: string;
      until?: string;
    }) =>
      adminService.performUserAction(input.userId, input.action, {
        reason: input.reason,
        ...(input.until ? { until: input.until } : {}),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });
}

export function useAdminRolesQuery() {
  return useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: () => adminService.getRoles(),
    retry: retryAdminQuery,
  });
}

export function useAdminReportsQuery(status: string) {
  return useQuery({
    queryKey: ['admin', 'reports', status],
    queryFn: () => adminService.getReports(status),
    retry: retryAdminQuery,
  });
}

export function useAdminAppealsQuery(status: string) {
  return useQuery({
    queryKey: ['admin', 'appeals', status],
    queryFn: () => adminService.getAppeals(status),
    retry: retryAdminQuery,
  });
}

export function useAdminAuditLogsQuery(action: string) {
  return useQuery({
    queryKey: ['admin', 'audit-logs', action],
    queryFn: () => adminService.getAuditLogs(action),
    retry: retryAdminQuery,
  });
}

export function useAdminUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) => adminService.updateSettings(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'settings'] }),
  });
}
