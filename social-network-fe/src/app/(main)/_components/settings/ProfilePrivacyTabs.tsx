'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { Ban, Camera, User, VolumeX } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { socialService } from '@/services/social.service';
import { useToast } from '@/hooks/useToast';
import { ApiError } from '@/lib/http/api-error';
import {
  Form,
  FormInput,
  FormSelect,
  FormSubmitButton,
  FormSwitch,
  FormTextarea,
} from '@/components/form';
import type { SocialUserRow } from '@/services/social.service';
import type {
  PrivacySettingsValues,
  ProfileSettingsValues,
} from '@/lib/validations/social.schema';

export function ProfileSettingsTab({
  form,
  saving,
  onSubmit,
}: {
  form: UseFormReturn<ProfileSettingsValues>;
  saving: boolean;
  onSubmit: (values: ProfileSettingsValues) => void;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const [uploadingKind, setUploadingKind] = React.useState<'AVATAR' | 'COVER' | null>(null);

  const handleMediaUpload = async (file: File, kind: 'AVATAR' | 'COVER') => {
    setUploadingKind(kind);
    try {
      const res = await socialService.uploadMedia(file, kind);
      const url = res.data?.publicUrl;
      if (!url) throw new Error('Thiếu đường dẫn ảnh');
      await socialService.updateProfile(
        kind === 'AVATAR' ? { avatarUrl: url } : { coverUrl: url }
      );
      await qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success(kind === 'AVATAR' ? 'Đã cập nhật ảnh đại diện' : 'Đã cập nhật ảnh bìa');
    } catch (err) {
      toast.error(
        'Tải ảnh thất bại',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.'
      );
    } finally {
      setUploadingKind(null);
    }
  };
  return (
    <Card className="rounded-2xl space-y-5">
      <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border-subtle)] pb-4">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-medium hover:border-[var(--accent-primary)]">
          <Camera className="h-3.5 w-3.5" /> Đổi ảnh đại diện
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleMediaUpload(file, 'AVATAR');
              e.target.value = '';
            }}
          />
        </label>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-medium hover:border-[var(--accent-primary)]">
          <Camera className="h-3.5 w-3.5" /> Đổi ảnh bìa
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleMediaUpload(file, 'COVER');
              e.target.value = '';
            }}
          />
        </label>
        {uploadingKind && (
          <span className="text-xs text-[var(--text-muted)]">
            Đang tải {uploadingKind === 'AVATAR' ? 'ảnh đại diện' : 'ảnh bìa'}...
          </span>
        )}
      </div>
      <Form form={form} onSubmit={onSubmit} className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold">
          <User className="h-4 w-4 text-[var(--accent-primary)]" /> Thông tin hồ sơ
        </div>
        <FormInput name="displayName" label="Tên hiển thị" />
        <FormTextarea name="bio" label="Tiểu sử" rows={3} maxLength={160} showCount />
        <FormInput name="website" label="Website" placeholder="https://..." />
        <FormInput name="location" label="Địa điểm" placeholder="TP. Hồ Chí Minh" />
        <FormSubmitButton loading={saving} className="rounded-full">
          Lưu thay đổi
        </FormSubmitButton>
      </Form>
    </Card>
  );
}

export function PrivacySettingsTab({
  form,
  saving,
  onSubmit,
  blockedUsers,
  mutedUsers,
  onUnblock,
  onUnmute,
}: {
  form: UseFormReturn<PrivacySettingsValues>;
  saving: boolean;
  onSubmit: (values: PrivacySettingsValues) => void;
  blockedUsers: SocialUserRow[];
  mutedUsers: SocialUserRow[];
  onUnblock: (userId: string) => void;
  onUnmute: (userId: string) => void;
}) {
  return (
    <div className="space-y-4">
      <Card className="rounded-2xl">
        <Form form={form} onSubmit={onSubmit} className="space-y-5">
          <FormSwitch
            name="isPrivate"
            label="Tài khoản riêng tư"
            description="Chỉ người được duyệt theo dõi mới xem được bài viết của bạn."
          />
          <div className="border-t border-[var(--border-subtle)] pt-4">
            <FormSelect
              name="dmPrivacy"
              label="Ai có thể nhắn tin cho bạn?"
              options={[
                { value: 'EVERYONE', label: 'Mọi người', description: 'Bất kỳ tài khoản nào cũng có thể nhắn tin' },
                { value: 'FOLLOWING', label: 'Chỉ người tôi theo dõi', description: 'Chặn tin nhắn từ người lạ' },
                { value: 'NONE', label: 'Không ai cả', description: 'Tạm khóa toàn bộ tin nhắn đến mới' },
              ]}
            />
          </div>
          <FormSubmitButton loading={saving} className="rounded-full">
            Lưu quyền riêng tư
          </FormSubmitButton>
        </Form>
      </Card>

      <Card className="space-y-3 rounded-2xl">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <Ban className="h-4 w-4 text-[var(--danger)]" /> Tài khoản đã chặn ({blockedUsers.length})
        </h2>
        {blockedUsers.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">Bạn chưa chặn tài khoản nào.</p>
        ) : (
          <div className="space-y-2">
            {blockedUsers.map((u) => (
              <div key={u.userId} className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-sm">
                <span>
                  <strong>{u.displayName}</strong>{' '}
                  <span className="text-xs text-[var(--text-muted)]">@{u.username}</span>
                </span>
                <Button size="sm" variant="outline" onClick={() => onUnblock(u.userId)}>
                  Bỏ chặn
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3 rounded-2xl">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <VolumeX className="h-4 w-4 text-[var(--text-muted)]" /> Tài khoản đã tắt tiếng ({mutedUsers.length})
        </h2>
        {mutedUsers.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">Bạn chưa tắt tiếng tài khoản nào.</p>
        ) : (
          <div className="space-y-2">
            {mutedUsers.map((u) => (
              <div key={u.userId} className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-sm">
                <span>
                  <strong>{u.displayName}</strong>{' '}
                  <span className="text-xs text-[var(--text-muted)]">@{u.username}</span>
                </span>
                <Button size="sm" variant="outline" onClick={() => onUnmute(u.userId)}>
                  Bật tiếng
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
