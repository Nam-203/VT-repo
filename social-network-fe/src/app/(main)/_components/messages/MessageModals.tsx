'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Badge, Button, Modal } from '@/components/ui';
import { Form, FormInput, FormSubmitButton } from '@/components/form';
import type { CallHistoryItem } from '@/services/social.service';
import type { CreateConversationValues } from '@/lib/validations/social.schema';

interface MessageModalsProps {
  newModalOpen: boolean;
  onCloseNew: () => void;
  newConvForm: UseFormReturn<CreateConversationValues>;
  onCreateConversation: (values: CreateConversationValues) => void;
  creating: boolean;
  historyOpen: boolean;
  onCloseHistory: () => void;
  callHistory: CallHistoryItem[];
}

export function MessageModals({
  newModalOpen,
  onCloseNew,
  newConvForm,
  onCreateConversation,
  creating,
  historyOpen,
  onCloseHistory,
  callHistory,
}: MessageModalsProps) {
  return (
    <>
      <Modal
        open={newModalOpen}
        onClose={onCloseNew}
        title="Cuộc trò chuyện mới"
        description="Nhập 1 @username để nhắn 1:1 hoặc nhiều @username cách nhau dấu phẩy để tạo nhóm."
      >
        <Form
          form={newConvForm}
          onSubmit={onCreateConversation}
          className="space-y-4"
        >
          <FormInput
            name="participantUsernames"
            label="Người nhận (@username)"
            placeholder="minh_nguyen, lan_tran"
          />
          <FormInput
            name="title"
            label="Tên nhóm (tùy chọn)"
            placeholder="Team Dev Việt Nam"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={onCloseNew}>
              Hủy
            </Button>
            <FormSubmitButton variant="primary" loading={creating}>
              Bắt đầu
            </FormSubmitButton>
          </div>
        </Form>
      </Modal>

      <Modal open={historyOpen} onClose={onCloseHistory} title="Lịch sử cuộc gọi">
        {callHistory.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--text-muted)]">
            Chưa có lịch sử cuộc gọi nào.
          </p>
        ) : (
          <div className="space-y-2">
            {callHistory.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm"
              >
                <div>
                  <p className="font-semibold">{item.peerName}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {item.callType === 'VIDEO' ? 'Video' : 'Thoại'} ·{' '}
                    {new Date(item.startedAt).toLocaleString('vi-VN')}
                  </p>
                </div>
                <Badge variant={item.status === 'MISSED' ? 'danger' : 'default'}>
                  {item.status}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </>
  );
}
