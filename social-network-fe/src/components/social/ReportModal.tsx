'use client';

import { useMutation } from '@tanstack/react-query';
import { Button, Modal } from '@/components/ui';
import { Form, FormSelect, FormSubmitButton, FormTextarea } from '@/components/form';
import { useZodForm } from '@/hooks/useZodForm';
import { socialService, type ReportPayload } from '@/services/social.service';
import { reportSchema, type ReportValues } from '@/lib/validations/social.schema';
import { ApiError } from '@/lib/http/api-error';
import { useToast } from '@/hooks/useToast';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetType: ReportPayload['targetType'];
  targetId: string;
  targetLabel?: string;
}

const REASON_OPTIONS = [
  { value: 'SPAM', label: 'Spam / Nội dung rác' },
  { value: 'HARASSMENT', label: 'Quấy rối / Bắt nạt' },
  { value: 'HATE_SPEECH', label: 'Ngôn từ thù ghét' },
  { value: 'IMPERSONATION', label: 'Giả mạo danh tính' },
  { value: 'SCAM', label: 'Lừa đảo / Liên kết độc hại' },
  { value: 'OTHER', label: 'Lý do khác' },
] as const;

export function ReportModal({
  open,
  onClose,
  targetType,
  targetId,
  targetLabel,
}: ReportModalProps) {
  const toast = useToast();
  const form = useZodForm({
    schema: reportSchema,
    defaultValues: { reasonCode: 'SPAM', description: '' },
  });

  const reportMutation = useMutation({
    mutationFn: (values: ReportValues) =>
      socialService.createReport({
        targetType,
        targetId,
        reasonCode: values.reasonCode,
        description: values.description ?? '',
      }),
    onSuccess: () => {
      toast.success('Đã gửi báo cáo vi phạm', 'Đội ngũ kiểm duyệt sẽ xem xét sớm nhất.');
      form.reset();
      onClose();
    },
    onError: (err) => {
      toast.error(
        'Chưa thể gửi báo cáo',
        err instanceof ApiError ? err.message : 'Vui lòng đăng nhập và thử lại.'
      );
    },
  });

  return (
    <Modal
      open={open}
      onClose={() => {
        form.reset();
        onClose();
      }}
      title="Báo cáo vi phạm"
      description={targetLabel ? `Báo cáo đối tượng: ${targetLabel}` : 'Giúp cộng đồng an toàn hơn.'}
    >
      <Form
        form={form}
        onSubmit={(values) => reportMutation.mutate(values)}
        className="space-y-4"
      >
        <FormSelect
          name="reasonCode"
          label="Lý do báo cáo"
          options={REASON_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
        />
        <FormTextarea
          name="description"
          label="Mô tả bổ sung (tùy chọn)"
          rows={3}
          maxLength={500}
          showCount
          placeholder="Cung cấp thêm ngữ cảnh giúp kiểm duyệt viên xử lý chính xác hơn..."
        />
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            type="button"
            onClick={() => {
              form.reset();
              onClose();
            }}
          >
            Hủy
          </Button>
          <FormSubmitButton variant="danger" loading={reportMutation.isPending}>
            Gửi báo cáo
          </FormSubmitButton>
        </div>
      </Form>
    </Modal>
  );
}
