'use client';

import { Phone, PhoneOff, Video } from 'lucide-react';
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
    <div className="relative flex w-full max-w-sm flex-col items-center overflow-hidden rounded-[28px] bg-gradient-to-b from-[#131f38] to-[#080d19] px-8 py-10 text-center shadow-[0_28px_80px_rgba(0,0,0,0.68)] ring-1 ring-white/12">
      <div className="pointer-events-none absolute -top-20 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl" />

      <span className="relative inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1 text-[11px] font-medium text-white/80 ring-1 ring-white/10">
        {callType === 'VIDEO' ? (
          <>
            <Video className="h-3.5 w-3.5 text-blue-400" /> Cuộc gọi Video đến
          </>
        ) : (
          <>
            <Phone className="h-3.5 w-3.5 text-emerald-400" /> Cuộc gọi Thoại đến
          </>
        )}
      </span>

      <div className="relative mt-7 flex items-center justify-center">
        <span className="absolute h-28 w-28 animate-ping rounded-full bg-emerald-500/15" />
        <span className="absolute h-24 w-24 rounded-full bg-emerald-500/20 blur-md" />
        <Avatar
          name={remoteName}
          size="xl"
          className="relative h-22 w-22 text-2xl ring-2 ring-white/25 shadow-2xl"
        />
      </div>

      <h2 className="relative mt-6 text-2xl font-bold tracking-tight text-white">
        {remoteName}
      </h2>
      <p className="relative mt-1.5 text-sm text-white/55">Đang đổ chuông...</p>

      <div className="relative mt-10 flex items-center gap-12">
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={onReject}
            aria-label="Từ chối"
            className="inline-flex h-15 w-15 items-center justify-center rounded-full bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-[0_8px_28px_rgba(220,38,38,0.45)] transition hover:scale-105 hover:from-red-400 hover:to-rose-500 cursor-pointer"
          >
            <PhoneOff className="h-6 w-6" />
          </button>
          <span className="text-xs font-medium text-white/70">Từ chối</span>
        </div>
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={onAccept}
            aria-label="Nghe máy"
            className="inline-flex h-15 w-15 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-[0_8px_28px_rgba(22,163,74,0.45)] transition hover:scale-105 hover:from-emerald-400 hover:to-green-500 cursor-pointer"
          >
            <Phone className="h-6 w-6" />
          </button>
          <span className="text-xs font-medium text-white/70">Nghe máy</span>
        </div>
      </div>
    </div>
  );
}
