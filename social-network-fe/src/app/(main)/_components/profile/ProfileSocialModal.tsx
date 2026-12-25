'use client';

import Link from 'next/link';
import { Avatar, Button, Modal, Tabs } from '@/components/ui';
import type { FollowRequestRow, SocialUserRow } from '@/services/social.service';

export type SocialModalTab = 'followers' | 'following' | 'requests';

interface ProfileSocialModalProps {
  socialModal: SocialModalTab | null;
  onChangeTab: (tab: SocialModalTab) => void;
  onClose: () => void;
  followers: SocialUserRow[];
  following: SocialUserRow[];
  requests: FollowRequestRow[];
  onRespondRequest: (id: string, action: 'accept' | 'reject') => void;
}

export function ProfileSocialModal({
  socialModal,
  onChangeTab,
  onClose,
  followers,
  following,
  requests,
  onRespondRequest,
}: ProfileSocialModalProps) {
  return (
    <Modal open={socialModal !== null} onClose={onClose} title="Mạng lưới kết nối">
      <div className="space-y-4">
        {socialModal && (
          <Tabs
            layoutId="social-modal-tabs"
            value={socialModal}
            onChange={onChangeTab}
            options={[
              { id: 'followers', label: 'Người theo dõi' },
              { id: 'following', label: 'Đang theo dõi' },
              { id: 'requests', label: 'Yêu cầu' },
            ]}
          />
        )}
        {socialModal === 'followers' &&
          (followers.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">Chưa có người theo dõi nào.</p>
          ) : (
            <div className="space-y-2">
              {followers.map((u) => (
                <Link key={u.userId} href={`/u/${u.username}`} onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-[var(--bg-surface-muted)]">
                  <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                  <div>
                    <p className="text-sm font-semibold">{u.displayName}</p>
                    <p className="text-xs text-[var(--text-muted)]">@{u.username}</p>
                  </div>
                </Link>
              ))}
            </div>
          ))}
        {socialModal === 'following' &&
          (following.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">Bạn chưa theo dõi ai.</p>
          ) : (
            <div className="space-y-2">
              {following.map((u) => (
                <Link key={u.userId} href={`/u/${u.username}`} onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-[var(--bg-surface-muted)]">
                  <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                  <div>
                    <p className="text-sm font-semibold">{u.displayName}</p>
                    <p className="text-xs text-[var(--text-muted)]">@{u.username}</p>
                  </div>
                </Link>
              ))}
            </div>
          ))}
        {socialModal === 'requests' &&
          (requests.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">Không có yêu cầu theo dõi nào.</p>
          ) : (
            <div className="space-y-2">
              {requests.map((req) => (
                <div key={req.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] px-3 py-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar src={req.avatarUrl} name={req.displayName} size="sm" />
                    <div>
                      <p className="text-sm font-semibold">{req.displayName}</p>
                      <p className="text-xs text-[var(--text-muted)]">@{req.username}</p>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="primary" onClick={() => onRespondRequest(req.id, 'accept')}>Duyệt</Button>
                    <Button size="sm" variant="outline" onClick={() => onRespondRequest(req.id, 'reject')}>Từ chối</Button>
                  </div>
                </div>
              ))}
            </div>
          ))}
      </div>
    </Modal>
  );
}
