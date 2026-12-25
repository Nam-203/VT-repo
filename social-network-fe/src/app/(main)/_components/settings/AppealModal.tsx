'use client';

import * as React from 'react';
import { Button, Modal } from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { ApiError } from '@/lib/http/api-error';
import { socialService } from '@/services/social.service';

interface AppealModalProps {
  open: boolean;
  onClose: () => void;
}

export function AppealModal({ open, onClose }: AppealModalProps) {
  const toast = useToast();
  const [reportId, setReportId] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportId.trim() || !reason.trim()) return;
    setLoading(true);
    try {
      await socialService.createAppeal({
        reportId: reportId.trim(),
        reason: reason.trim(),
      });
      toast.success('Đã gửi đơn khiếu nại', 'Đội ngũ kiểm duyệt sẽ xem xét sớm nhất.');
      setReportId('');
      setReason('');
      onClose();
    } catch (err) {
      toast.error(
        'Chưa thể gửi khiếu nại',
        err instanceof ApiError ? err.message : 'Vui lòng kiểm tra mã báo cáo (UUID).'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Gửi khiếu nại kiểm duyệt"
      description="Nhập mã báo cáo (UUID) và lý do bạn cho rằng quyết định kiểm duyệt cần được xem xét lại."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <input
          value={reportId}
          onChange={(e) => setReportId(e.target.value)}
          required
          placeholder="Mã báo cáo (VD: 550e8400-e29b-41d4-a716-446655440000)"
          className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
        />
        <textarea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          placeholder="Trình bày lý do khiếu nại..."
          className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" type="button" onClick={onClose}>Hủy</Button>
          <Button type="submit" loading={loading}>Gửi khiếu nại</Button>
        </div>
      </form>
    </Modal>
  );
}
