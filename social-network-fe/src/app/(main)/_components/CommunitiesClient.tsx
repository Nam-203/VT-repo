'use client';

import * as React from 'react';
import Link from 'next/link';
import { Plus, Search, Users } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Modal, Tabs } from '@/components/ui';
import {
  Form,
  FormInput,
  FormSubmitButton,
  FormSwitch,
  FormTextarea,
} from '@/components/form';
import { useZodForm } from '@/hooks/useZodForm';
import { useAuth } from '@/hooks/useAuth';
import { useCommunitiesQuery, useCreateCommunity } from '@/hooks/queries/useSocialQueries';
import { ApiError } from '@/lib/http/api-error';
import {
  createCommunitySchema,
  type CreateCommunityValues,
} from '@/lib/validations/social.schema';
import { useToast } from '@/hooks/useToast';

type CommunityTab = 'discover' | 'joined';

export function CommunitiesClient() {
  const toast = useToast();
  const { isAuthenticated } = useAuth();
  const [tab, setTab] = React.useState<CommunityTab>('discover');
  const [search, setSearch] = React.useState('');
  const [createOpen, setCreateOpen] = React.useState(false);

  const form = useZodForm({
    schema: createCommunitySchema,
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      isPrivate: false,
    },
  });

  const { data: items = [], isError, refetch } = useCommunitiesQuery(tab);
  const createCommunity = useCreateCommunity();
  const filtered = items.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));

  const closeModal = () => {
    setCreateOpen(false);
    form.reset();
  };

  const onCreate = (values: CreateCommunityValues) => {
    createCommunity.mutate(
      {
        name: values.name,
        slug: values.slug,
        description: values.description ?? '',
        isPrivate: values.isPrivate,
      },
      {
        onSuccess: () => {
          toast.success('Đã tạo cộng đồng mới');
          closeModal();
        },
        onError: (err) => toast.error('Chưa thể tạo cộng đồng', err instanceof ApiError ? err.message : 'Vui lòng đăng nhập và thử lại.'),
      }
    );
  };

  return (
    <div className="space-y-5">
      <Card className="space-y-4 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold tracking-tight">Cộng đồng</h1>
          {isAuthenticated && (
            <Button size="sm" className="rounded-full" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Tạo cộng đồng
            </Button>
          )}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input id="communities-search-input" name="communitySearch" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm cộng đồng theo tên hoặc chủ đề..." className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 pl-10 pr-4 text-sm focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:outline-none" />
        </div>
        <Tabs layoutId="community-tabs" value={tab} onChange={setTab} options={[{ id: 'discover', label: 'Khám phá' }, { id: 'joined', label: 'Đã tham gia' }]} />
      </Card>

      {isError ? (
        <Card className="flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <h2 className="text-base font-bold text-[var(--danger)]">Không tải được danh sách cộng đồng</h2>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">Máy chủ đang tạm thời gián đoạn. Vui lòng thử lại.</p>
          <Button variant="outline" size="sm" className="mt-4 rounded-full" onClick={() => void refetch()}>
            Thử lại
          </Button>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="rounded-2xl p-6">
          <EmptyState icon={<Users className="h-10 w-10 text-[var(--accent-primary)]" />} title="Chưa có cộng đồng nào" description="Tạo không gian thảo luận theo chủ đề (Công nghệ, Lập trình, Du lịch, Gaming...) để kết nối thành viên cùng đam mê." action={isAuthenticated ? <Button className="rounded-full" onClick={() => setCreateOpen(true)}>Tạo cộng đồng đầu tiên</Button> : <Link href="/login"><Button className="rounded-full">Đăng nhập để tạo</Button></Link>} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.map((c) => (
            <Link key={c.id} href={`/communities/${c.slug}`}>
              <Card className="h-full space-y-2 rounded-2xl transition-all hover:border-[var(--accent-primary)]/40 hover:shadow-[var(--shadow-sm)]">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-bold">{c.name}</h2>
                  <Badge variant={c.isPrivate ? 'warning' : 'info'}>{c.isPrivate ? 'Riêng tư' : 'Công khai'}</Badge>
                </div>
                <p className="line-clamp-2 text-sm text-[var(--text-secondary)]">{c.description}</p>
                <p className="text-xs text-[var(--text-muted)]">{c.membersCount ?? 0} thành viên</p>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={closeModal} title="Tạo cộng đồng mới">
        <Form form={form} onSubmit={onCreate} className="space-y-4">
          <FormInput name="name" label="Tên cộng đồng" placeholder="Công nghệ Việt Nam" />
          <FormInput name="slug" label="Đường dẫn (slug)" placeholder="cong-nghe-viet" />
          <FormTextarea
            name="description"
            label="Mô tả"
            rows={3}
            maxLength={300}
            showCount
            placeholder="Nội quy và chủ đề thảo luận của cộng đồng..."
          />
          <FormSwitch
            name="isPrivate"
            label="Cộng đồng riêng tư"
            description="Quản trị viên duyệt thủ công từng yêu cầu tham gia."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={closeModal}>Hủy</Button>
            <FormSubmitButton variant="primary" loading={createCommunity.isPending}>Tạo cộng đồng</FormSubmitButton>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
