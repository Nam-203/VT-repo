'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useZodForm } from '@/hooks/useZodForm';
import { useAuth, useLogout } from '@/hooks/useAuth';
import { authService } from '@/services/auth.service';
import { socialService, type NotificationPreferences } from '@/services/social.service';
import { ApiError } from '@/lib/http/api-error';
import { changePasswordSchema, type ChangePasswordValues } from '@/lib/validations/auth.schema';
import {
  privacySettingsSchema,
  profileSettingsSchema,
  type PrivacySettingsValues,
  type ProfileSettingsValues,
} from '@/lib/validations/social.schema';
import { useToast } from '@/hooks/useToast';

export type SettingsTab = 'profile' | 'privacy' | 'security' | 'notifications' | 'appearance';
const VALID_TABS: SettingsTab[] = ['profile', 'privacy', 'security', 'notifications', 'appearance'];

const DEFAULT_NOTI_PREFS: NotificationPreferences = {
  like: true,
  reply: true,
  repost: true,
  follow: true,
  mention: true,
  message: true,
  call: true,
};

export function useSettings() {
  const toast = useToast();
  const qc = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get('tab') as SettingsTab | null;
  const tab: SettingsTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'profile';
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const logout = useLogout();
  const [deleteModalOpen, setDeleteModalOpen] = React.useState(false);
  const [deletePassword, setDeletePassword] = React.useState('');

  const handleTabChange = (nextTab: SettingsTab) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', nextTab);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const profileForm = useZodForm({
    schema: profileSettingsSchema,
    defaultValues: {
      displayName: user?.displayName ?? user?.name ?? '',
      bio: user?.bio ?? '',
      website: user?.website ?? '',
      location: user?.location ?? '',
    },
  });

  const privacyForm = useZodForm({
    schema: privacySettingsSchema,
    defaultValues: {
      isPrivate: Boolean(user?.isPrivate),
      dmPrivacy: 'EVERYONE',
    },
  });

  const passwordForm = useZodForm({
    schema: changePasswordSchema,
    defaultValues: { currentPassword: '', newPassword: '', comfirmPassword: '' },
  });

  const { reset: resetProfile } = profileForm;
  const { reset: resetPrivacy } = privacyForm;

  React.useEffect(() => {
    if (!user) return;
    resetProfile({
      displayName: user.displayName ?? user.name ?? '',
      bio: user.bio ?? '',
      website: user.website ?? '',
      location: user.location ?? '',
    });
    resetPrivacy({
      isPrivate: Boolean(user.isPrivate),
      dmPrivacy: user.dmPrivacy ?? 'EVERYONE',
    });
  }, [user, resetProfile, resetPrivacy]);

  const { data: sessions = [] } = useQuery({
    queryKey: ['auth', 'sessions'],
    enabled: isAuthenticated && tab === 'security',
    queryFn: () => authService.getSessions().catch(() => []),
  });

  const { data: blockedUsers = [] } = useQuery({
    queryKey: ['social', 'blocks'],
    enabled: isAuthenticated && tab === 'privacy',
    queryFn: () => socialService.getBlockedUsers().catch(() => []),
  });

  const { data: mutedUsers = [] } = useQuery({
    queryKey: ['social', 'mutes'],
    enabled: isAuthenticated && tab === 'privacy',
    queryFn: () => socialService.getMutedUsers().catch(() => []),
  });

  const { data: notiPrefs = DEFAULT_NOTI_PREFS } = useQuery({
    queryKey: ['notifications', 'preferences'],
    enabled: isAuthenticated && tab === 'notifications',
    queryFn: () =>
      socialService
        .getNotificationPreferences()
        .then((d) => d ?? DEFAULT_NOTI_PREFS)
        .catch(() => DEFAULT_NOTI_PREFS),
  });

  const saveProfile = useMutation({
    mutationFn: (values: ProfileSettingsValues) =>
      socialService.updateProfile({
        displayName: values.displayName,
        bio: values.bio ?? '',
        website: values.website ?? '',
        location: values.location ?? '',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success('Đã cập nhật hồ sơ');
    },
    onError: (err) =>
      toast.error(
        'Chưa thể lưu thay đổi',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại sau.'
      ),
  });

  const savePrivacy = useMutation({
    mutationFn: (values: PrivacySettingsValues) =>
      socialService.updateSettings({
        isPrivate: values.isPrivate,
        dmPrivacy: values.dmPrivacy,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success('Đã lưu cài đặt quyền riêng tư');
    },
    onError: (err) =>
      toast.error(
        'Chưa thể cập nhật',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại sau.'
      ),
  });

  const changePassword = useMutation({
    mutationFn: (values: ChangePasswordValues) => authService.changePassword(values),
    onSuccess: () => {
      passwordForm.reset();
      toast.success('Đã đổi mật khẩu thành công');
    },
    onError: (err) =>
      toast.error(
        'Chưa thể đổi mật khẩu',
        err instanceof ApiError ? err.message : undefined
      ),
  });

  const revokeSession = useMutation({
    mutationFn: authService.revokeSession,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      toast.success('Đã đăng xuất thiết bị');
    },
    onError: () => toast.error('Chưa thể thu hồi phiên'),
  });

  const logoutAll = useMutation({
    mutationFn: authService.logoutAll,
    onSuccess: async () => {
      await logout.mutateAsync().catch(() => undefined);
      toast.info('Đã đăng xuất khỏi tất cả thiết bị');
      router.push('/login');
    },
    onError: () => toast.error('Chưa thể đăng xuất tất cả thiết bị'),
  });

  const toggleNotiPref = useMutation({
    mutationFn: (patch: Partial<NotificationPreferences>) =>
      socialService.updateNotificationPreferences(patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications', 'preferences'] });
      toast.success('Đã cập nhật tùy chọn thông báo');
    },
    onError: () => toast.error('Chưa thể lưu tùy chọn thông báo'),
  });

  const unblockMutation = useMutation({
    mutationFn: socialService.unblockUser,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['social', 'blocks'] });
      toast.success('Đã bỏ chặn tài khoản');
    },
  });

  const unmuteMutation = useMutation({
    mutationFn: socialService.unmuteUser,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['social', 'mutes'] });
      toast.success('Đã bật lại tiếng tài khoản');
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: authService.deleteAccount,
    onSuccess: async () => {
      setDeleteModalOpen(false);
      await logout.mutateAsync().catch(() => undefined);
      toast.info('Tài khoản đã được xóa');
      router.push('/');
    },
    onError: (err) =>
      toast.error(
        'Chưa thể xóa tài khoản',
        err instanceof ApiError ? err.message : undefined
      ),
  });

  return {
    tab,
    handleTabChange,
    user,
    isAuthenticated,
    authLoading,
    profileForm,
    privacyForm,
    passwordForm,
    sessions,
    blockedUsers,
    mutedUsers,
    notiPrefs,
    saveProfile,
    savePrivacy,
    changePassword,
    revokeSession,
    logoutAll,
    toggleNotiPref,
    unblockMutation,
    unmuteMutation,
    deleteModalOpen,
    setDeleteModalOpen,
    deletePassword,
    setDeletePassword,
    deleteAccountMutation,
  };
}
