'use client';

import * as React from 'react';
import { Copy, RefreshCw, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card } from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { ApiError } from '@/lib/http/api-error';
import { authService } from '@/services/auth.service';
import { TwoFactorSetupModal } from './TwoFactorSetupModal';

interface TwoFactorRecoveryCardProps {
  isTwoFactorEnabled?: boolean;
  userEmail?: string;
}

export function TwoFactorRecoveryCard({
  isTwoFactorEnabled,
  userEmail,
}: TwoFactorRecoveryCardProps) {
  const toast = useToast();
  const [loading, setLoading] = React.useState(false);
  const [codes, setCodes] = React.useState<string[]>([]);
  const [modalMode, setModalMode] = React.useState<'enable' | 'disable' | null>(null);

  const handleRegenerate = async () => {
    setLoading(true);
    try {
      const res = await authService.regenerateRecoveryCodes();
      const nextCodes = res.data?.recoveryCodes ?? [];
      setCodes(nextCodes);
      if (nextCodes.length > 0) {
        toast.success('Đã tạo 10 mã dự phòng mới', 'Hãy lưu trữ ở nơi an toàn ngay bây giờ.');
      } else {
        toast.info('Không nhận được mã dự phòng từ máy chủ');
      }
    } catch (err) {
      toast.error(
        'Chưa thể tạo mã dự phòng',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại sau.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAll = async () => {
    if (codes.length === 0) return;
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      toast.success('Đã sao chép toàn bộ 10 mã dự phòng');
    } catch {
      toast.error('Không thể truy cập clipboard');
    }
  };

  return (
    <Card className="space-y-3 rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-[var(--success)]" />
          <div>
            <h2 className="text-sm font-bold">Xác thực hai lớp (2FA TOTP)</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Trạng thái: {isTwoFactorEnabled ? 'Đã bật' : 'Chưa bật'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isTwoFactorEnabled ? 'success' : 'default'}>
            {isTwoFactorEnabled ? 'Bảo vệ cao' : 'Khuyến nghị bật'}
          </Badge>
          {isTwoFactorEnabled ? (
            <>
              <Button
                size="sm"
                variant="outline"
                loading={loading}
                onClick={() => void handleRegenerate()}
                className="rounded-full"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Tạo lại 10 mã dự phòng
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setModalMode('disable')}
                className="rounded-full text-[var(--danger)]"
              >
                Tắt 2FA
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              variant="primary"
              onClick={() => setModalMode('enable')}
              className="rounded-full"
            >
              Bật 2FA
            </Button>
          )}
        </div>
      </div>

      <TwoFactorSetupModal
        key={modalMode ?? 'closed'}
        mode={modalMode}
        email={userEmail}
        onClose={() => setModalMode(null)}
        onEnabled={(nextCodes) => setCodes(nextCodes)}
        onDisabled={() => setCodes([])}
      />

      {codes.length > 0 && (
        <div className="space-y-3 rounded-xl border border-[var(--warning)]/40 bg-[var(--bg-surface-muted)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Các mã cũ đã bị vô hiệu hóa. Mỗi mã dưới đây chỉ dùng được <strong>một lần</strong> khi bạn mất quyền truy cập ứng dụng 2FA.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {codes.map((code) => (
              <code
                key={code}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-center font-mono text-xs font-semibold tracking-wider"
              >
                {code}
              </code>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => void handleCopyAll()} className="rounded-full">
              <Copy className="h-3.5 w-3.5" /> Sao chép tất cả
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCodes([])} className="rounded-full">
              Đã lưu, ẩn mã
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
