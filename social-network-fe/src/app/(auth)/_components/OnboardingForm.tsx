'use client';

import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { Form, FormInput, FormSubmitButton, FormTextarea } from '@/components/form';
import { useZodForm } from '@/hooks/useZodForm';
import { socialService } from '@/services/social.service';
import { ApiError } from '@/lib/http/api-error';
import { onboardingSchema, type OnboardingValues } from '@/lib/validations/auth.schema';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/lib/cn';

const TOPICS = [
  'Công nghệ', 'Lập trình', 'Thiết kế', 'Du lịch', 'Ẩm thực', 'Thể thao',
  'Âm nhạc', 'Phim ảnh', 'Kinh doanh', 'Nhiếp ảnh', 'Sách & Học tập', 'Gaming',
] as const;

export function OnboardingForm() {
  const router = useRouter();
  const toast = useToast();

  const form = useZodForm({
    schema: onboardingSchema,
    defaultValues: {
      username: '',
      displayName: '',
      bio: '',
      interests: [],
    },
  });

  const selectedTopics = form.watch('interests') ?? [];

  const saveMutation = useMutation({
    mutationFn: (values: OnboardingValues) =>
      socialService.updateProfile({
        username: values.username,
        displayName: values.displayName,
        bio: values.bio ?? '',
        interests: values.interests,
      }),
    onSuccess: () => {
      toast.success('Hồ sơ đã sẵn sàng!');
      router.push('/');
    },
    onError: (err) => {
      toast.error('Chưa thể lưu hồ sơ', err instanceof ApiError ? err.message : 'Vui lòng thử lại sau.');
    },
  });

  const toggleTopic = (topic: string) => {
    const next = selectedTopics.includes(topic)
      ? selectedTopics.filter((t) => t !== topic)
      : [...selectedTopics, topic];
    form.setValue('interests', next, { shouldValidate: true });
  };

  return (
    <Card className="w-full max-w-lg space-y-6 rounded-2xl p-6 sm:p-8 shadow-[var(--shadow-md)]">
      <div className="space-y-2 text-center">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
          <Sparkles className="h-6 w-6" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Hoàn thiện hồ sơ của bạn</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Chọn tên người dùng duy nhất và chủ đề bạn yêu thích
        </p>
      </div>
      <Form form={form} onSubmit={(values) => saveMutation.mutate(values)} className="space-y-5">
        <FormInput
          name="username"
          label="Tên người dùng (@username)"
          placeholder="minh_nguyen"
          hint="Chữ thường không dấu, số và dấu gạch dưới (3–30 ký tự)"
        />
        <FormInput name="displayName" label="Tên hiển thị" placeholder="Minh Nguyễn" />
        <FormTextarea
          name="bio"
          label="Giới thiệu ngắn"
          rows={2}
          maxLength={160}
          showCount
          placeholder="Bạn thích điều gì?"
        />
        <div className="space-y-2">
          <p className="text-sm font-medium">Chủ đề quan tâm ({selectedTopics.length})</p>
          <div className="flex flex-wrap gap-2">
            {TOPICS.map((topic) => {
              const active = selectedTopics.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => toggleTopic(topic)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  )}
                >
                  {topic}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex gap-2 pt-2">
          <Button type="button" variant="outline" size="lg" className="rounded-full" onClick={() => router.push('/')}>
            Bỏ qua
          </Button>
          <FormSubmitButton variant="primary" size="lg" loading={saveMutation.isPending} className="flex-1 rounded-full">
            Bắt đầu khám phá
          </FormSubmitButton>
        </div>
      </Form>
    </Card>
  );
}
