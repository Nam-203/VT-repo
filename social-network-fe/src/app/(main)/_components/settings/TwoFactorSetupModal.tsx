'use client';

import * as React from 'react';
import Image from 'next/image';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Modal } from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { ApiError } from '@/lib/http/api-error';
import { authService } from '@/services/auth.service';

interface TwoFactorSetupModalProps {
  mode: 'enable' | 'disable' | null;
  email?: string;
  onClose: () => void;
  onEnabled: (recoveryCodes: string[]) => void;
  onDisabled: () => void;
}

export function TwoFactorSetupModal({
  mode,
  email,
  onClose,
  onEnabled,
  onDisabled,
}: TwoFactorSetupModalProps) {
  const toast = useToast();
  const qc = useQueryClient();
  const [step, setStep] = React.useState<1 | 2>(1);
  const [type, setType] = React.useState<'APP' | 'PIN'>('APP');
  const [qrCodeDataUrl, setQrCodeDataUrl] = React.useState<string | null>(null);
  const [setupUri, setSetupUri] = React.useState<string | null>(null);
  const [otp, setOtp] = React.useState('');
  const [twoFactorCode, setTwoFactorCode] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const handleRequestEnable = async () => {
    if (!email) {
      toast.error('Không tìm thấy email tài khoản');
      return;
    }
    setLoading(true);
    try {
      const res = await authService.generate2faSetup({ email, type });
      setQrCodeDataUrl(res.data?.qrCodeDataUrl ?? null);
      setSetupUri(res.data?.setupUri ?? null);
      setStep(2);
      toast.success('Đã gửi mã OTP về email của bạn');
    } catch (err) {
      toast.error(
        'Chưa thể khởi tạo 2FA',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại sau.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      const res = await authService.verify2faSetup({
        email,
        otp: otp.trim(),
        twoFactorCode: twoFactorCode.trim(),
        type,
      });
      await qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      onEnabled(res.data?.recoveryCodes ?? []);
      toast.success('Đã bật xác thực hai lớp (2FA)');
      onClose();
    } catch (err) {
      toast.error(
        'Xác nhận 2FA thất bại',
        err instanceof ApiError ? err.message : 'Vui lòng kiểm tra mã OTP và mã 2FA.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRequestDisable = async () => {
    if (!email) return;
    setLoading(true);
    try {
      await authService.requestDisable2fa(email);
      setStep(2);
      toast.success('Đã gửi OTP xác nhận tắt 2FA tới email');
    } catch (err) {
      toast.error(
        'Chưa thể gửi OTP',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại sau.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      await authService.confirmDisable2fa({ email, otp: otp.trim() });
      await qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      onDisabled();
      toast.success('Đã tắt xác thực hai lớp (2FA)');
      onClose();
    } catch (err) {
      toast.error(
        'Chưa thể tắt 2FA',
        err instanceof ApiError ? err.message : 'Mã OTP không hợp lệ.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={Boolean(mode)}
      onClose={onClose}
      title={mode === 'enable' ? 'Bật xác thực hai lớp (2FA)' : 'Tắt xác thực hai lớp (2FA)'}
      description={
        mode === 'enable'
          ? 'Bảo vệ tài khoản bằng ứng dụng Authenticator (TOTP) hoặc mã PIN.'
          : 'Tắt 2FA sẽ đăng xuất toàn bộ thiết bị hiện tại.'
      }
    >
      {mode === 'enable' && step === 1 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={type === 'APP' ? 'primary' : 'outline'}
              onClick={() => setType('APP')}
              className="rounded-xl"
            >
              Authenticator App
            </Button>
            <Button
              type="button"
              variant={type === 'PIN' ? 'primary' : 'outline'}
              onClick={() => setType('PIN')}
              className="rounded-xl"
            >
              Mã PIN (4–6 số)
            </Button>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Mã xác minh OTP sẽ được gửi tới <strong>{email ?? 'email của bạn'}</strong>.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={onClose}>Hủy</Button>
            <Button loading={loading} onClick={() => void handleRequestEnable()}>
              Gửi mã OTP tới email
            </Button>
          </div>
        </div>
      )}

      {mode === 'enable' && step === 2 && (
        <form onSubmit={(e) => void handleConfirmEnable(e)} className="space-y-4">
          {qrCodeDataUrl && (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-white p-3">
              <Image src={qrCodeDataUrl} alt="QR 2FA" width={160} height={160} unoptimized />
              {setupUri && (
                <p className="max-w-full truncate font-mono text-[10px] text-slate-600">{setupUri}</p>
              )}
            </div>
          )}
          <input
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            required
            placeholder="Nhập mã OTP từ email"
            className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <input
            value={twoFactorCode}
            onChange={(e) => setTwoFactorCode(e.target.value)}
            required
            placeholder={type === 'APP' ? 'Mã 6 số từ ứng dụng Authenticator' : 'Tạo mã PIN (4–6 số)'}
            className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={onClose}>Hủy</Button>
            <Button type="submit" loading={loading}>Xác nhận bật 2FA</Button>
          </div>
        </form>
      )}

      {mode === 'disable' && step === 1 && (
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Chúng tôi sẽ gửi mã OTP xác nhận tới <strong>{email}</strong> để đảm bảo chính bạn yêu cầu tắt 2FA.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={onClose}>Hủy</Button>
            <Button variant="danger" loading={loading} onClick={() => void handleRequestDisable()}>
              Gửi OTP xác nhận tắt 2FA
            </Button>
          </div>
        </div>
      )}

      {mode === 'disable' && step === 2 && (
        <form onSubmit={(e) => void handleConfirmDisable(e)} className="space-y-4">
          <input
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            required
            placeholder="Nhập mã OTP xác nhận tắt 2FA"
            className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm focus:border-[var(--danger)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={onClose}>Hủy</Button>
            <Button variant="danger" type="submit" loading={loading}>Xác nhận tắt 2FA</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
