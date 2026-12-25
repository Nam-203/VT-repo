'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Scale } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Modal, Skeleton, Tabs } from '@/components/ui';
import { useAdminAppealsQuery } from '@/hooks/queries/useAdminQueries';
import { adminService, type AppealItem } from '@/services/admin.service';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';

type AppealStatusFilter = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL';

export function AdminAppealsSection() {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = React.useState<AppealStatusFilter>('PENDING');
  const [target, setTarget] = React.useState<{
    appeal: AppealItem;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [note, setNote] = React.useState('');

  const { data: appeals = [], isLoading, isError, error } = useAdminAppealsQuery(status);

  const resolveMutation = useMutation({
    mutationFn: ({
      appealId,
      decision,
      noteText,
    }: {
      appealId: string;
      decision: 'APPROVED' | 'REJECTED';
      noteText: string;
    }) => adminService.resolveAppeal(appealId, { status: decision, note: noteText }),
    onSuccess: () => {
      setTarget(null);
      setNote('');
      qc.invalidateQueries({ queryKey: ['admin', 'appeals'] });
      qc.invalidateQueries({ queryKey: ['admin', 'reports'] });
      toast.success('Đã cập nhật quyết định khiếu nại');
    },
    onError: (err) => {
      toast.error(
        'Chưa thể xử lý khiếu nại',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại sau.'
      );
    },
  });

  return (
    <div className="space-y-4">
      <Tabs
        layoutId="admin-appeal-tabs"
        value={status}
        onChange={setStatus}
        options={[
          { id: 'PENDING', label: 'Chờ duyệt' },
          { id: 'APPROVED', label: 'Chấp thuận' },
          { id: 'REJECTED', label: 'Từ chối' },
          { id: 'ALL', label: 'Tất cả' },
        ]}
      />
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
        </div>
      ) : isError ? (
        <Card className="rounded-2xl p-6 text-sm text-[var(--danger)]">
          Không thể tải danh sách khiếu nại: {error instanceof ApiError ? error.message : 'Vui lòng thử lại.'}
        </Card>
      ) : appeals.length === 0 ? (
        <Card className="rounded-2xl p-8">
          <EmptyState
            icon={<Scale className="h-10 w-10 text-[var(--accent-primary)]" />}
            title="Không có khiếu nại nào"
            description="Hiện chưa có đơn khiếu nại trong mục này."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {appeals.map((a) => (
            <Card key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      a.status === 'APPROVED'
                        ? 'success'
                        : a.status === 'REJECTED'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {a.status}
                  </Badge>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Báo cáo: {a.reportId}
                  </span>
                </div>
                <p className="text-sm">{a.reason}</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Gửi lúc: {new Date(a.createdAt).toLocaleString('vi-VN')}
                </p>
                {a.reviewNote && (
                  <p className="text-xs text-[var(--text-secondary)]">Ghi chú duyệt: {a.reviewNote}</p>
                )}
              </div>
              {a.status === 'PENDING' && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setTarget({ appeal: a, decision: 'APPROVED' })}
                  >
                    Chấp thuận
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setTarget({ appeal: a, decision: 'REJECTED' })}
                  >
                    Từ chối
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(target)}
        onClose={() => {
          setTarget(null);
          setNote('');
        }}
        title={target?.decision === 'APPROVED' ? 'Chấp thuận khiếu nại' : 'Từ chối khiếu nại'}
        description="Nếu chấp thuận, báo cáo liên quan sẽ được chuyển sang DISMISSED và ghi vào Audit Logs."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!target) return;
            resolveMutation.mutate({
              appealId: target.appeal.id,
              decision: target.decision,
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
            placeholder="Nhập lý do chấp thuận / từ chối khiếu nại..."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setTarget(null)}>
              Hủy
            </Button>
            <Button
              variant={target?.decision === 'REJECTED' ? 'danger' : 'primary'}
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
