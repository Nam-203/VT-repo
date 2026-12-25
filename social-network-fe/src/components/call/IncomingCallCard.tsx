'use client';

import { Phone, PhoneOff } from 'lucide-react';
import { Avatar } from '@/components/ui';

interface IncomingCallCardProps {
  remoteName: string;
  callType: 'AUDIO' | 'VIDEO';
  onAccept: () => void;
  onReject: () => void;
}

export function IncomingCallCard({
  remoteName,
  callType,
  onAccept,
  onReject,
}: IncomingCallCardProps) {
  return (
    <div className="flex w-full max-w-sm flex-col items-center rounded-3xl border border-white/10 bg-[#0f172a] p-8 text-center shadow-2xl">
      <Avatar name={remoteName} size="xl" className="ring-4 ring-[#2563EB]/40" />
      <h2 className="mt-5 text-xl font-bold">{remoteName}</h2>
      <p className="mt-1 text-sm text-white/70">
        {callType === 'VIDEO' ? 'Cuộc gọi video đến...' : 'Cuộc gọi thoại đến...'}
      </p>
      <div className="mt-8 flex items-center gap-6">
        <button
          type="button"
          onClick={onReject}
          aria-label="Từ chối"
          className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#dc2626] text-white hover:opacity-90 cursor-pointer"
        >
          <PhoneOff className="h-6 w-6" />
        </button>
        <button
          type="button"
          onClick={onAccept}
          aria-label="Chấp nhận"
          className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#16a34a] text-white hover:opacity-90 cursor-pointer"
        >
          <Phone className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
