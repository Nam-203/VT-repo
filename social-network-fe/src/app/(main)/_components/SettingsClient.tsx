'use client';

import Link from 'next/link';
import { Lock } from 'lucide-react';
import { Button, Card, EmptyState, Modal, Skeleton, Tabs } from '@/components/ui';
import { useSettings } from '@/hooks/useSettings';
import { PrivacySettingsTab, ProfileSettingsTab } from './settings/ProfilePrivacyTabs';
import { SecuritySettingsTab } from './settings/SecuritySettingsTab';
import {
  AppearanceSettingsTab,
  NotificationsSettingsTab,
} from './settings/NotificationsAppearanceTabs';

export function SettingsClient() {
  const s = useSettings();

  return (
    <div className="space-y-5">
      <Card className="space-y-4 rounded-2xl p-4 sm:p-5">
        <h1 className="text-xl font-bold tracking-tight">Cài đặt</h1>
        <Tabs
          layoutId="settings-tabs"
          value={s.tab}
          onChange={s.handleTabChange}
          options={[
            { id: 'profile', label: 'Hồ sơ' },
            { id: 'privacy', label: 'Riêng tư' },
            { id: 'security', label: 'Bảo mật' },
            { id: 'notifications', label: 'Thông báo' },
            { id: 'appearance', label: 'Giao diện' },
          ]}
        />
      </Card>

      {s.tab === 'appearance' ? (
        <AppearanceSettingsTab />
      ) : s.authLoading ? (
        <Card className="space-y-4 rounded-2xl p-6">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </Card>
      ) : !s.isAuthenticated ? (
        <Card className="rounded-2xl p-6">
          <EmptyState
            icon={<Lock className="h-10 w-10 text-[var(--accent-primary)]" />}
            title="Đăng nhập để quản lý cài đặt"
            description="Cập nhật hồ sơ, bảo mật 2FA, phiên thiết bị và quyền riêng tư của tài khoản."
            action={
              <Link href="/login">
                <Button className="rounded-full">Đăng nhập</Button>
              </Link>
            }
          />
        </Card>
      ) : s.tab === 'profile' ? (
        <ProfileSettingsTab
          form={s.profileForm}
          saving={s.saveProfile.isPending}
          onSubmit={(values) => s.saveProfile.mutate(values)}
        />
      ) : s.tab === 'privacy' ? (
        <PrivacySettingsTab
          form={s.privacyForm}
          saving={s.savePrivacy.isPending}
          onSubmit={(values) => s.savePrivacy.mutate(values)}
          blockedUsers={s.blockedUsers}
          mutedUsers={s.mutedUsers}
          onUnblock={(id) => s.unblockMutation.mutate(id)}
          onUnmute={(id) => s.unmuteMutation.mutate(id)}
        />
      ) : s.tab === 'security' ? (
        <SecuritySettingsTab
          passwordForm={s.passwordForm}
          changingPassword={s.changePassword.isPending}
          onChangePassword={(values) => s.changePassword.mutate(values)}
          isTwoFactorEnabled={s.user?.isTwoFactorEnabled}
          userEmail={s.user?.email}
          sessions={s.sessions}
          onRevokeSession={(id) => s.revokeSession.mutate(id)}
          loggingOutAll={s.logoutAll.isPending}
          onLogoutAll={() => s.logoutAll.mutate()}
          onOpenDelete={() => s.setDeleteModalOpen(true)}
        />
      ) : (
        <NotificationsSettingsTab
          prefs={s.notiPrefs}
          onToggle={(patch) => s.toggleNotiPref.mutate(patch)}
        />
      )}

      <Modal
        open={s.deleteModalOpen}
        onClose={() => {
          s.setDeleteModalOpen(false);
          s.setDeletePassword('');
        }}
        title="Xác nhận xóa tài khoản"
        description="Nhập mật khẩu hiện tại để xác nhận thao tác này."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!s.deletePassword.trim()) return;
            s.deleteAccountMutation.mutate(s.deletePassword);
          }}
          className="space-y-4"
        >
          <input
            id="delete-account-password"
            name="password"
            type="password"
            value={s.deletePassword}
            onChange={(e) => s.setDeletePassword(e.target.value)}
            placeholder="Nhập mật khẩu xác nhận"
            className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm focus:border-[var(--danger)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => s.setDeleteModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="danger" type="submit" loading={s.deleteAccountMutation.isPending}>
              Xóa vĩnh viễn
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
