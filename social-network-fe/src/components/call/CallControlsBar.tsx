'use client';

import {
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Settings2,
  Video,
  VideoOff,
} from 'lucide-react';
import { cn } from '@/lib/cn';

interface CallControlsBarProps {
  muted: boolean;
  cameraOn: boolean;
  screenSharing: boolean;
  devicesOpen: boolean;
  audioDevices: MediaDeviceInfo[];
  videoDevices: MediaDeviceInfo[];
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onToggleScreenShare: () => void;
  onToggleDevices: () => void;
  onSwitchDevice: (kind: 'audioinput' | 'videoinput', deviceId: string) => void;
  onEnd: () => void;
}

export function CallControlsBar({
  muted,
  cameraOn,
  screenSharing,
  devicesOpen,
  audioDevices,
  videoDevices,
  onToggleMute,
  onToggleCamera,
  onToggleScreenShare,
  onToggleDevices,
  onSwitchDevice,
  onEnd,
}: CallControlsBarProps) {
  return (
    <div className="relative z-30 flex shrink-0 flex-col items-center px-4 pb-5 pt-2">
      {devicesOpen && (audioDevices.length > 0 || videoDevices.length > 0) && (
        <div className="mb-3 flex flex-wrap items-center justify-center gap-4 rounded-2xl bg-[#0e172a]/95 px-4 py-3 text-xs shadow-2xl ring-1 ring-white/10 backdrop-blur-xl">
          {audioDevices.length > 0 && (
            <label className="flex items-center gap-2">
              <span className="text-white/60">Micro</span>
              <select
                onChange={(e) => onSwitchDevice('audioinput', e.target.value)}
                className="max-w-[200px] rounded-xl bg-white/[0.08] px-3 py-1.5 text-white ring-1 ring-white/10 focus:outline-none focus:ring-[#3b82f6]"
              >
                {audioDevices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId} className="bg-[#0f172a]">
                    {d.label || 'Microphone'}
                  </option>
                ))}
              </select>
            </label>
          )}
          {videoDevices.length > 0 && (
            <label className="flex items-center gap-2">
              <span className="text-white/60">Camera</span>
              <select
                onChange={(e) => onSwitchDevice('videoinput', e.target.value)}
                className="max-w-[200px] rounded-xl bg-white/[0.08] px-3 py-1.5 text-white ring-1 ring-white/10 focus:outline-none focus:ring-[#3b82f6]"
              >
                {videoDevices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId} className="bg-[#0f172a]">
                    {d.label || 'Camera'}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      <div className="flex items-center gap-2.5 rounded-full bg-white/[0.07] px-3.5 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-white/12 backdrop-blur-2xl">
        <button
          type="button"
          onClick={onToggleMute}
          title={muted ? 'Bật micro' : 'Tắt micro'}
          aria-label={muted ? 'Bật micro' : 'Tắt micro'}
          className={cn(
            'inline-flex h-12 w-12 items-center justify-center rounded-full transition-all duration-150 cursor-pointer',
            muted
              ? 'bg-red-500/20 text-red-400 ring-1 ring-red-500/40 hover:bg-red-500/30'
              : 'bg-white/10 text-white hover:bg-white/20'
          )}
        >
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={onToggleCamera}
          title={cameraOn ? 'Tắt camera' : 'Bật camera'}
          aria-label={cameraOn ? 'Tắt camera' : 'Bật camera'}
          className={cn(
            'inline-flex h-12 w-12 items-center justify-center rounded-full transition-all duration-150 cursor-pointer',
            !cameraOn
              ? 'bg-white/[0.07] text-white/65 hover:bg-white/15 hover:text-white'
              : 'bg-white/15 text-white ring-1 ring-white/20 hover:bg-white/25'
          )}
        >
          {cameraOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={onToggleScreenShare}
          title={screenSharing ? 'Dừng chia sẻ màn hình' : 'Chia sẻ màn hình'}
          aria-label="Chia sẻ màn hình"
          className={cn(
            'inline-flex h-12 w-12 items-center justify-center rounded-full transition-all duration-150 cursor-pointer',
            screenSharing
              ? 'bg-[#2563EB] text-white shadow-[0_0_20px_rgba(37,99,235,0.55)] ring-1 ring-blue-400/50 hover:bg-[#3b82f6]'
              : 'bg-white/10 text-white hover:bg-white/20'
          )}
        >
          <MonitorUp className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleDevices}
          title="Cài đặt thiết bị"
          aria-label="Chọn thiết bị"
          className={cn(
            'inline-flex h-12 w-12 items-center justify-center rounded-full transition-all duration-150 cursor-pointer',
            devicesOpen
              ? 'bg-white/20 text-white ring-1 ring-white/25'
              : 'bg-white/10 text-white/85 hover:bg-white/20 hover:text-white'
          )}
        >
          <Settings2 className="h-5 w-5" />
        </button>

        <div className="mx-1 h-7 w-px bg-white/12" />

        <button
          type="button"
          onClick={onEnd}
          title="Kết thúc cuộc gọi"
          aria-label="Kết thúc cuộc gọi"
          className="inline-flex h-12 w-16 items-center justify-center rounded-full bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-[0_6px_22px_rgba(220,38,38,0.45)] transition-all duration-150 hover:from-red-400 hover:to-rose-500 cursor-pointer"
        >
          <PhoneOff className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
