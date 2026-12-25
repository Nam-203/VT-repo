'use client';

import * as React from 'react';
import { Card } from '@/components/ui';
import { Form, FormInput, FormSelect, FormSubmitButton } from '@/components/form';
import { useZodForm } from '@/hooks/useZodForm';
import { DEFAULT_SYSTEM_SETTINGS } from '@/types/contracts';
import { useAdminSettingsQuery, useAdminUpdateSettings } from '@/hooks/queries/useAdminQueries';
import { ApiError } from '@/lib/http/api-error';
import {
  adminSystemSettingsSchema,
  type AdminSystemSettingsValues,
} from '@/lib/validations/social.schema';
import { useToast } from '@/hooks/useToast';

function normalizeSettingsMap(
  raw: Record<string, unknown> | Array<{ key: string; value: unknown }> | undefined
): Record<string, unknown> {
  if (!raw) return {};
  if (Array.isArray(raw)) {
    const out: Record<string, unknown> = {};
    for (const item of raw) {
      if (item && typeof item.key === 'string') out[item.key] = item.value;
    }
    return out;
  }
  return raw;
}

function asNumber(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function AdminSettingsClient() {
  const toast = useToast();
  const settingsQuery = useAdminSettingsQuery();
  const updateSettings = useAdminUpdateSettings();

  const form = useZodForm({
    schema: adminSystemSettingsSchema,
    defaultValues: {
      postMaxLength: DEFAULT_SYSTEM_SETTINGS['post.max_length'],
      postMaxImages: DEFAULT_SYSTEM_SETTINGS['post.max_images'],
      reelMinDuration: DEFAULT_SYSTEM_SETTINGS['reel.min_duration_seconds'],
      reelMaxDuration: DEFAULT_SYSTEM_SETTINGS['reel.max_duration_seconds'],
      reelMaxSizeMb: DEFAULT_SYSTEM_SETTINGS['reel.max_size_mb'],
      chatMaxGroup: DEFAULT_SYSTEM_SETTINGS['chat.max_group_members'],
      callMaxGroup: DEFAULT_SYSTEM_SETTINGS['call.max_group_participants'],
      aiProvider: 'gemini',
    },
  });

  const { reset } = form;
  React.useEffect(() => {
    if (!settingsQuery.data) return;
    const map = normalizeSettingsMap(settingsQuery.data);
    const provider = String(map['ai.provider'] ?? 'gemini');
    reset({
      postMaxLength: asNumber(map['post.max_length'], DEFAULT_SYSTEM_SETTINGS['post.max_length']),
      postMaxImages: asNumber(map['post.max_images'], DEFAULT_SYSTEM_SETTINGS['post.max_images']),
      reelMinDuration: asNumber(map['reel.min_duration_seconds'], DEFAULT_SYSTEM_SETTINGS['reel.min_duration_seconds']),
      reelMaxDuration: asNumber(map['reel.max_duration_seconds'], DEFAULT_SYSTEM_SETTINGS['reel.max_duration_seconds']),
      reelMaxSizeMb: asNumber(map['reel.max_size_mb'], DEFAULT_SYSTEM_SETTINGS['reel.max_size_mb']),
      chatMaxGroup: asNumber(map['chat.max_group_members'], DEFAULT_SYSTEM_SETTINGS['chat.max_group_members']),
      callMaxGroup: asNumber(map['call.max_group_participants'], DEFAULT_SYSTEM_SETTINGS['call.max_group_participants']),
      aiProvider: provider === 'openai' || provider === 'self_hosted' ? provider : 'gemini',
    });
  }, [settingsQuery.data, reset]);

  const onSave = (values: AdminSystemSettingsValues) => {
    updateSettings.mutate(
      {
        'post.max_length': values.postMaxLength,
        'post.max_images': values.postMaxImages,
        'reel.min_duration_seconds': values.reelMinDuration,
        'reel.max_duration_seconds': values.reelMaxDuration,
        'reel.max_size_mb': values.reelMaxSizeMb,
        'chat.max_group_members': values.chatMaxGroup,
        'call.max_group_participants': values.callMaxGroup,
        'ai.provider': values.aiProvider,
      },
      {
        onSuccess: () => toast.success('Đã lưu cấu hình hệ thống'),
        onError: (err) => toast.error('Chưa thể lưu cấu hình', err instanceof ApiError ? err.message : 'Kiểm tra quyền ADMIN và thử lại.'),
      }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cấu hình động (system_settings)</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">Điều chỉnh giới hạn toàn nền tảng không cần deploy lại. Mọi thay đổi được ghi vào Audit Logs.</p>
      </div>
      <Card className="rounded-2xl">
        <Form form={form} onSubmit={onSave} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput name="postMaxLength" label="Ký tự tối đa / bài viết" type="number" />
            <FormInput name="postMaxImages" label="Số ảnh tối đa / bài viết" type="number" />
            <FormInput name="reelMinDuration" label="Reels tối thiểu (giây)" type="number" />
            <FormInput name="reelMaxDuration" label="Reels tối đa (giây)" type="number" />
            <FormInput name="reelMaxSizeMb" label="Dung lượng video Reels tối đa (MB)" type="number" />
            <FormInput name="chatMaxGroup" label="Thành viên tối đa / nhóm chat" type="number" />
            <FormInput name="callMaxGroup" label="Người tham gia tối đa / gọi nhóm" type="number" />
            <FormSelect
              name="aiProvider"
              label="AI Provider (Phase 11)"
              options={[
                { value: 'gemini', label: 'Gemini API (mặc định)' },
                { value: 'openai', label: 'OpenAI Compatible' },
                { value: 'self_hosted', label: 'Self-hosted' },
              ]}
            />
          </div>
          <FormSubmitButton loading={updateSettings.isPending} className="rounded-full">Lưu cấu hình runtime</FormSubmitButton>
        </Form>
      </Card>
    </div>
  );
}
