'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Modal, Skeleton, Tabs } from '@/components/ui';
import { useAdminReportsQuery } from '@/hooks/queries/useAdminQueries';
import { adminService, type ReportItem } from '@/services/admin.service';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';
import { AdminAppealsSection } from './AdminAppealsSection';

type ReportStatusFilter = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';
type ModerationView = 'reports' | 'appeals';

export function AdminReportsClient() {
  const qc = useQueryClient();
  const toast = useToast();
  const [view, setView] = React.useState<ModerationView>('reports');
  const [status, setStatus] = React.useState<ReportStatusFilter>('OPEN');
  const [target, setTarget] = React.useState<{
    report: ReportItem;
    resolution: 'RESOLVED' | 'DISMISSED';
  } | null>(null);
  const [note, setNote] = React.useState('');

  const { data: reports = [], isLoading, isError, error } = useAdminReportsQuery(status);

  const resolveMutation = useMutation({
    mutationFn: ({
      reportId,
      resolution,
      noteText,
    }: {
      reportId: string;
      resolution: 'RESOLVED' | 'DISMISSED';
      noteText: string;
    }) => adminService.resolveReport(reportId, { resolution, note: noteText }),
    onSuccess: () => {
      setTarget(null);
      setNote('');
      qc.invalidateQueries({ queryKey: ['admin', 'reports'] });
      toast.success('Đã cập nhật trạng thái báo cáo');
    },
    onError: (err) => {
      toast.error(
        'Chưa thể xử lý báo cáo',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại sau.'
      );
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Báo cáo &amp; Khiếu nại</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Xử lý báo cáo vi phạm và xem xét khiếu nại từ người dùng.
        </p>
      </div>
      <Tabs
        layoutId="admin-moderation-view"
        value={view}
        onChange={setView}
        options={[
          { id: 'reports', label: 'Báo cáo vi phạm' },
          { id: 'appeals', label: 'Khiếu nại' },
        ]}
      />
      {view === 'appeals' ? (
        <AdminAppealsSection />
      ) : (
        <>
          <Tabs
            layoutId="admin-report-tabs"
            value={status}
            onChange={setStatus}
            options={[
              { id: 'OPEN', label: 'Đang mở' },
              { id: 'IN_REVIEW', label: 'Đang xem xét' },
              { id: 'RESOLVED', label: 'Đã xử lý' },
              { id: 'DISMISSED', label: 'Bỏ qua' },
            ]}
          />
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
        </div>
      ) : isError ? (
        <Card className="rounded-2xl p-6 text-sm text-[var(--danger)]">
          Không thể tải hàng đợi báo cáo: {error instanceof ApiError ? error.message : 'Vui lòng thử lại.'}
        </Card>
      ) : reports.length === 0 ? (
        <Card className="rounded-2xl p-8">
          <EmptyState
            icon={<ShieldAlert className="h-10 w-10 text-[var(--danger)]" />}
            title="Không có báo cáo nào"
            description="Hàng đợi báo cáo vi phạm hiện đang trống."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <Card key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="danger">{r.targetType}</Badge>
                  <span className="text-sm font-semibold">{r.reasonCode}</span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">{r.targetId}</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{r.description}</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Tạo lúc: {new Date(r.createdAt).toLocaleString('vi-VN')}
                </p>
                {r.resolutionNote && (
                  <p className="text-xs text-[var(--success)]">Ghi chú xử lý: {r.resolutionNote}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="warning">{r.status}</Badge>
                {(r.status === 'OPEN' || r.status === 'IN_REVIEW') && (
                  <>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => setTarget({ report: r, resolution: 'RESOLVED' })}
                    >
                      Xử lý vi phạm
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setTarget({ report: r, resolution: 'DISMISSED' })}
                    >
                      Bỏ qua
                    </Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
        </>
      )}

      <Modal
        open={Boolean(target)}
        onClose={() => {
          setTarget(null);
          setNote('');
        }}
        title={target?.resolution === 'RESOLVED' ? 'Xử lý vi phạm' : 'Bỏ qua báo cáo'}
        description="Ghi chú sẽ được lưu vĩnh viễn vào Audit Logs."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!target) return;
            resolveMutation.mutate({
              reportId: target.report.id,
              resolution: target.resolution,
              noteText: note.trim(),
            });
          }}
          className="space-y-4"
        >
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            required
            placeholder="Nhập lý do / quyết định kiểm duyệt..."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setTarget(null)}>
              Hủy
            </Button>
            <Button
              variant={target?.resolution === 'RESOLVED' ? 'danger' : 'primary'}
              type="submit"
              loading={resolveMutation.isPending}
            >
              Xác nhận
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
