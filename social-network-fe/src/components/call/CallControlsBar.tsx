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
import { Button } from '@/components/ui';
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
    <>
      {devicesOpen && (audioDevices.length > 0 || videoDevices.length > 0) && (
        <div className="flex flex-wrap items-center gap-4 border-t border-white/10 bg-[#0b1222] px-5 py-3 text-xs">
          {audioDevices.length > 0 && (
            <label className="flex items-center gap-2">
              <span className="text-white/70">Micro:</span>
              <select
                onChange={(e) => onSwitchDevice('audioinput', e.target.value)}
                className="rounded-lg border border-white/15 bg-[#162036] px-2.5 py-1 text-white"
              >
                {audioDevices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || 'Microphone'}
                  </option>
                ))}
              </select>
            </label>
          )}
          {videoDevices.length > 0 && (
            <label className="flex items-center gap-2">
              <span className="text-white/70">Camera:</span>
              <select
                onChange={(e) => onSwitchDevice('videoinput', e.target.value)}
                className="rounded-lg border border-white/15 bg-[#162036] px-2.5 py-1 text-white"
              >
                {videoDevices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || 'Camera'}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 bg-[#0b1222] px-4 py-4">
        <Button
          type="button"
          variant={muted ? 'danger' : 'ghost'}
          size="icon"
          onClick={onToggleMute}
          aria-label={muted ? 'Bật micro' : 'Tắt micro'}
          className="h-12 w-12 bg-white/10 text-white hover:bg-white/20"
        >
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </Button>
        <Button
          type="button"
          variant={!cameraOn ? 'danger' : 'ghost'}
          size="icon"
          onClick={onToggleCamera}
          aria-label={cameraOn ? 'Tắt camera' : 'Bật camera'}
          className="h-12 w-12 bg-white/10 text-white hover:bg-white/20"
        >
          {cameraOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
        </Button>
        <Button
          type="button"
          variant={screenSharing ? 'primary' : 'ghost'}
          size="icon"
          onClick={onToggleScreenShare}
          aria-label="Chia sẻ màn hình"
          className={cn(
            'h-12 w-12 text-white',
            !screenSharing && 'bg-white/10 hover:bg-white/20'
          )}
        >
          <MonitorUp className="h-5 w-5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggleDevices}
          aria-label="Chọn thiết bị"
          className="h-12 w-12 bg-white/10 text-white hover:bg-white/20"
        >
          <Settings2 className="h-5 w-5" />
        </Button>
        <Button
          type="button"
          variant="danger"
          size="icon"
          onClick={onEnd}
          aria-label="Kết thúc cuộc gọi"
          className="h-12 w-14 rounded-full"
        >
          <PhoneOff className="h-5 w-5" />
        </Button>
      </div>
    </>
  );
}
