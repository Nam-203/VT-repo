'use client';

import { Mic, MicOff } from 'lucide-react';
import { Avatar } from '@/components/ui';

interface MiniParticipant {
  id: string;
  name: string;
  isLocal?: boolean;
  muted?: boolean;
}

interface CallMiniParticipantsProps {
  participants: MiniParticipant[];
}

export function CallMiniParticipants({ participants }: CallMiniParticipantsProps) {
  if (participants.length === 0) return null;

  return (
    <div className="pointer-events-none absolute bottom-3 right-5 z-30 flex max-w-[calc(100%-2.5rem)] flex-wrap items-center justify-end gap-2">
      {participants.map((p) => (
        <div
          key={p.id}
          className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-[#0b1222]/85 px-3 py-2 text-white shadow-lg ring-1 ring-white/15 backdrop-blur-md"
        >
          <Avatar name={p.name} size="sm" className="ring-1 ring-white/20" />
          <div className="min-w-0">
            <p className="max-w-[140px] truncate text-xs font-semibold leading-tight">
              {p.isLocal ? 'Bạn' : p.name}
            </p>
            <p className="text-[10px] leading-tight text-white/60">
              {p.muted ? 'Đang tắt mic' : 'Đang bật mic'}
            </p>
          </div>
          {p.muted ? (
            <MicOff className="h-3.5 w-3.5 shrink-0 text-red-400" />
          ) : (
            <Mic className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          )}
        </div>
      ))}
    </div>
  );
}
