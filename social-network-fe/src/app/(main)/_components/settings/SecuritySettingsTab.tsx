'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Lock, LogOut, Scale, Smartphone, Trash2 } from 'lucide-react';
import { Badge, Button, Card } from '@/components/ui';
import { Form, FormInput, FormSubmitButton } from '@/components/form';
import { useToast } from '@/hooks/useToast';
import { ApiError } from '@/lib/http/api-error';
import { arrayBufferToBase64Url, base64UrlToUint8Array, spkiDerToPem } from '@/lib/webauthn';
import { socialService } from '@/services/social.service';
import type { SessionDeviceItem } from '@/services/auth.service';
import type { ChangePasswordValues } from '@/lib/validations/auth.schema';
import type { UseFormReturn } from 'react-hook-form';
import { TwoFactorRecoveryCard } from './TwoFactorRecoveryCard';
import { AppealModal } from './AppealModal';

function formatUserAgent(ua?: string | null): string {
  if (!ua) return 'Thiết bị trình duyệt';
  if (/^node\b/i.test(ua.trim())) return 'Dịch vụ hệ thống (API)';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Trình duyệt';
  const os = /Windows/i.test(ua)
    ? 'Windows'
    : /Mac OS X|Macintosh/i.test(ua)
      ? 'macOS'
      : /Android/i.test(ua)
        ? 'Android'
        : /iPhone|iPad/i.test(ua)
          ? 'iOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : '';
  return os ? `${browser} trên ${os}` : browser;
}

interface SecuritySettingsTabProps {
  passwordForm: UseFormReturn<ChangePasswordValues>;
  changingPassword: boolean;
  onChangePassword: (values: ChangePasswordValues) => void;
  isTwoFactorEnabled?: boolean;
  userEmail?: string;
  sessions: SessionDeviceItem[];
  onRevokeSession: (sessionId: string) => void;
  loggingOutAll: boolean;
  onLogoutAll: () => void;
  onOpenDelete: () => void;
}

export function SecuritySettingsTab({
  passwordForm,
  changingPassword,
  onChangePassword,
  isTwoFactorEnabled,
  userEmail,
  sessions,
  onRevokeSession,
  loggingOutAll,
  onLogoutAll,
  onOpenDelete,
}: SecuritySettingsTabProps) {
  const toast = useToast();
  const qc = useQueryClient();
  const [addingPasskey, setAddingPasskey] = React.useState(false);
  const [appealOpen, setAppealOpen] = React.useState(false);

  const { data: passkeys = [] } = useQuery({
    queryKey: ['auth', 'passkeys'],
    queryFn: () => socialService.getPasskeys().catch(() => []),
  });

  const handleAddPasskey = async () => {
    if (typeof window === 'undefined' || !('PublicKeyCredential' in window) || !navigator.credentials?.create) {
      toast.info('Trình duyệt hiện tại chưa hỗ trợ WebAuthn/Passkeys');
      return;
    }
    setAddingPasskey(true);
    try {
      const optRes = await socialService.getPasskeyRegisterOptions();
      const opts = optRes.data;
      if (!opts) throw new Error('Không nhận được challenge WebAuthn');
      const credential = (await navigator.credentials.create({
        publicKey: {
          challenge: base64UrlToUint8Array(opts.challenge),
          rp: opts.rp,
          user: {
            id: base64UrlToUint8Array(opts.user.id),
            name: opts.user.name,
            displayName: opts.user.displayName,
          },
          pubKeyCredParams: [
            { alg: -7, type: 'public-key' },
            { alg: -257, type: 'public-key' },
          ],
          timeout: 60_000,
          attestation: 'none',
        },
      })) as PublicKeyCredential | null;
      if (!credential) {
        toast.info('Đã hủy đăng ký Passkey');
        return;
      }
      const response = credential.response as AuthenticatorAttestationResponse;
      const spki = typeof response.getPublicKey === 'function' ? response.getPublicKey() : null;
      const publicKey = spki
        ? spkiDerToPem(spki)
        : arrayBufferToBase64Url(response.attestationObject);
      await socialService.verifyPasskeyRegister({
        credentialId: credential.id,
        publicKey,
        deviceName: navigator.platform || 'Trình duyệt',
        challenge: opts.challenge,
        clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
      });
      await qc.invalidateQueries({ queryKey: ['auth', 'passkeys'] });
      toast.success('Đã đăng ký Passkey mới');
    } catch (err) {
      toast.error(
        'Chưa thể thêm Passkey',
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Trình duyệt hoặc HTTPS chưa cho phép tạo Passkey.'
      );
    } finally {
      setAddingPasskey(false);
    }
  };

  const handleDeletePasskey = async (id: string) => {
    try {
      await socialService.deletePasskey(id);
      await qc.invalidateQueries({ queryKey: ['auth', 'passkeys'] });
      toast.success('Đã xóa Passkey');
    } catch {
      toast.error('Chưa thể xóa Passkey');
    }
  };

  return (
    <div className="space-y-4">
      <Card className="rounded-2xl">
        <Form form={passwordForm} onSubmit={onChangePassword} className="space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Lock className="h-4 w-4 text-[var(--accent-primary)]" /> Đổi mật khẩu
          </h2>
          <FormInput name="currentPassword" label="Mật khẩu hiện tại" type="password" autoComplete="current-password" />
          <FormInput name="newPassword" label="Mật khẩu mới" type="password" autoComplete="new-password" />
          <FormInput name="comfirmPassword" label="Nhập lại mật khẩu mới" type="password" autoComplete="new-password" />
          <FormSubmitButton loading={changingPassword} className="rounded-full">
            Cập nhật mật khẩu
          </FormSubmitButton>
        </Form>
      </Card>

      <TwoFactorRecoveryCard isTwoFactorEnabled={isTwoFactorEnabled} userEmail={userEmail} />

      <Card className="space-y-3 rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <KeyRound className="h-4 w-4 text-[var(--accent-primary)]" /> Passkeys / WebAuthn ({passkeys.length})
          </h2>
          <Button size="sm" variant="outline" loading={addingPasskey} onClick={() => void handleAddPasskey()} className="rounded-full">
            Thêm Passkey
          </Button>
        </div>
        {passkeys.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Đăng nhập không cần mật khẩu bằng khóa bảo mật hoặc sinh trắc học.
          </p>
        ) : (
          <div className="space-y-2">
            {passkeys.map((pk) => (
              <div key={pk.id} className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs">
                <div>
                  <p className="font-semibold">{pk.deviceName}</p>
                  <p className="text-[var(--text-muted)]">{new Date(pk.createdAt).toLocaleString('vi-VN')}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => void handleDeletePasskey(pk.id)}>
                  Xóa
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-4 rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Smartphone className="h-4 w-4 text-[var(--accent-primary)]" /> Thiết bị & phiên đăng nhập
          </h2>
          <Button
            variant="outline"
            size="sm"
            loading={loggingOutAll}
            onClick={onLogoutAll}
            className="rounded-full"
          >
            <LogOut className="h-3.5 w-3.5" /> Đăng xuất tất cả
          </Button>
        </div>
        {sessions.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Tự động làm mới access token qua HttpOnly refresh token rotation + thu hồi 0s trên Redis.
          </p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm">
                <div>
                  <p className="font-semibold">
                    {s.deviceName ?? formatUserAgent(s.userAgent)}{' '}
                    {s.isCurrent && <Badge variant="success">Hiện tại</Badge>}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {s.ipAddress ?? '—'} · Hoạt động: {new Date(s.lastActiveAt).toLocaleString('vi-VN')}
                  </p>
                </div>
                {!s.isCurrent && (
                  <Button size="sm" variant="ghost" onClick={() => onRevokeSession(s.id)}>
                    Thu hồi
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-3 rounded-2xl">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Scale className="h-4 w-4 text-[var(--accent-primary)]" /> Khiếu nại kiểm duyệt
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Cho rằng một quyết định báo cáo bị nhầm lẫn? Gửi đơn để quản trị viên xem xét lại.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setAppealOpen(true)} className="rounded-full">
          Gửi khiếu nại
        </Button>
      </Card>

      <AppealModal open={appealOpen} onClose={() => setAppealOpen(false)} />

      <Card className="space-y-3 rounded-2xl border-[var(--danger)]/30">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--danger)]">
          <Trash2 className="h-4 w-4" /> Vùng nguy hiểm
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Xóa vĩnh viễn tài khoản sẽ đăng xuất toàn bộ phiên và ẩn dữ liệu cá nhân theo chính sách quyền riêng tư.
        </p>
        <Button variant="danger" size="sm" onClick={onOpenDelete} className="rounded-full">
          Xóa tài khoản
        </Button>
      </Card>
    </div>
  );
}
