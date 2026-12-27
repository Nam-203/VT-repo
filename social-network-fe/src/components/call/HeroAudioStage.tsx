'use client';

import { Mic, MicOff } from 'lucide-react';
import { Avatar } from '@/components/ui';
import { cn } from '@/lib/cn';

interface HeroAudioStageProps {
  remoteName: string;
  peerJoined: boolean;
  connectionFailed: boolean;
  statusText: string;
  muted: boolean;
}

export function HeroAudioStage({
  remoteName,
  peerJoined,
  connectionFailed,
  statusText,
  muted,
}: HeroAudioStageProps) {
  return (
    <div className="relative z-10 flex h-full flex-col items-center justify-center">
      <div className="relative flex items-center justify-center">
        <span
          className={cn(
            'absolute h-40 w-40 rounded-full blur-2xl transition-opacity',
            peerJoined ? 'bg-emerald-500/18' : 'animate-pulse bg-blue-500/18'
          )}
        />
        <span
          className={cn(
            'absolute h-36 w-36 rounded-full ring-1',
            peerJoined
              ? 'animate-pulse ring-emerald-400/20'
              : 'animate-ping ring-blue-400/20'
          )}
        />
        <Avatar
          name={remoteName}
          size="xl"
          className="relative h-28 w-28 text-3xl shadow-2xl ring-2 ring-white/20"
        />
      </div>
      <h2 className="mt-7 text-2xl font-bold tracking-tight text-white">
        {remoteName}
      </h2>
      <p
        className={cn(
          'mt-2 text-sm',
          connectionFailed
            ? 'text-red-400'
            : peerJoined
              ? 'text-emerald-300/90'
              : 'text-white/60'
        )}
      >
        {statusText}
      </p>

      <div className="absolute bottom-3 right-1 inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3 py-1.5 text-xs text-white/85 ring-1 ring-white/10 backdrop-blur-md">
        {muted ? (
          <MicOff className="h-3.5 w-3.5 text-red-400" />
        ) : (
          <Mic className="h-3.5 w-3.5 text-emerald-400" />
        )}
        <span>Bạn · {muted ? 'Đã tắt micro' : 'Đang bật micro'}</span>
      </div>
    </div>
  );
}
