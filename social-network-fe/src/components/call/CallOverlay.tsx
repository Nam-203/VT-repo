'use client';

import { AnimatePresence, motion } from 'motion/react';
import { Maximize2, Minimize2, Pin, PinOff, Wifi } from 'lucide-react';
import { Avatar } from '@/components/ui';
import { formatCallDuration, useLiveKitCall } from '@/hooks/useLiveKitCall';
import { IncomingCallCard } from './IncomingCallCard';
import { CallControlsBar } from './CallControlsBar';
import { cn } from '@/lib/cn';

export function CallOverlay() {
  const {
    phase,
    remoteName,
    callType,
    connectionState,
    networkQuality,
    startedAt,
    orderedParticipants,
    hasVideoTrack,
    pinnedParticipantId,
    muted,
    cameraOn,
    screenSharing,
    fullscreen,
    devicesOpen,
    setDevicesOpen,
    audioDevices,
    videoDevices,
    containerRef,
    mediaContainerRef,
    handleAccept,
    handleReject,
    handleToggleMute,
    handleToggleCamera,
    handleToggleScreenShare,
    handleSwitchDevice,
    handleToggleFullscreen,
    handleEnd,
    togglePin,
  } = useLiveKitCall();

  const qualityLabel =
    networkQuality === 'excellent'
      ? 'Rất tốt'
      : networkQuality === 'good'
        ? 'Ổn định'
        : networkQuality === 'poor'
          ? 'Mạng yếu'
          : 'LiveKit SFU';

  return (
    <AnimatePresence>
      {phase !== 'idle' && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#070b14]/92 p-4 text-white backdrop-blur-md"
        >
          {phase === 'incoming' ? (
            <IncomingCallCard
              remoteName={remoteName}
              callType={callType}
              onAccept={handleAccept}
              onReject={handleReject}
            />
          ) : (
            <div
              ref={containerRef}
              className="flex h-[min(92dvh,760px)] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0f172a] shadow-2xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
                <div>
                  <h2 className="text-sm font-bold">{remoteName}</h2>
                  <p className="text-xs text-white/65 tabular-nums">
                    {callType === 'VIDEO' ? 'Cuộc gọi video' : 'Cuộc gọi thoại'} ·{' '}
                    {formatCallDuration(startedAt)}
                    {connectionState === 'reconnecting' && ' · Đang kết nối lại...'}
                    {connectionState === 'failed' && ' · Chưa kết nối được SFU'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs',
                      networkQuality === 'poor' ? 'text-[#f87171]' : 'text-[#4ade80]'
                    )}
                  >
                    <Wifi className="h-3.5 w-3.5" /> {qualityLabel}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    aria-label="Toàn màn hình"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                  >
                    {fullscreen ? (
                      <Minimize2 className="h-4 w-4" />
                    ) : (
                      <Maximize2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="relative flex-1 overflow-auto p-4">
                <div
                  ref={mediaContainerRef}
                  className={cn(
                    'absolute inset-4 grid grid-cols-1 gap-3 sm:grid-cols-2',
                    hasVideoTrack ? 'z-20' : 'pointer-events-none z-0 opacity-0'
                  )}
                />
                <div
                  className={cn(
                    'relative z-10 grid h-full gap-3',
                    hasVideoTrack && 'opacity-0 pointer-events-none',
                    orderedParticipants.length <= 2
                      ? 'sm:grid-cols-2'
                      : 'grid-cols-2 lg:grid-cols-4'
                  )}
                >
                  {orderedParticipants.map((p) => {
                    const isPinned = pinnedParticipantId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={cn(
                          'relative flex flex-col items-center justify-center rounded-2xl border bg-[#162036]/85 p-4 backdrop-blur-sm',
                          isPinned
                            ? 'border-[#3b82f6] ring-2 ring-[#3b82f6]/40 sm:col-span-2'
                            : 'border-white/10'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => togglePin(p.id)}
                          aria-label={isPinned ? 'Bỏ ghim' : 'Ghim người tham gia'}
                          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white/80 hover:bg-black/60 hover:text-white cursor-pointer"
                        >
                          {isPinned ? (
                            <PinOff className="h-3.5 w-3.5" />
                          ) : (
                            <Pin className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <Avatar name={p.name} size="xl" />
                        <span className="mt-3 text-sm font-semibold">{p.name}</span>
                        <span className="mt-1 text-[11px] text-white/60">
                          {p.isLocal
                            ? cameraOn
                              ? 'Camera đang bật'
                              : 'Camera tắt'
                            : p.muted
                              ? 'Đã tắt micro'
                              : 'Đang trong phòng'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <CallControlsBar
                muted={muted}
                cameraOn={cameraOn}
                screenSharing={screenSharing}
                devicesOpen={devicesOpen}
                audioDevices={audioDevices}
                videoDevices={videoDevices}
                onToggleMute={handleToggleMute}
                onToggleCamera={handleToggleCamera}
                onToggleScreenShare={handleToggleScreenShare}
                onToggleDevices={() => setDevicesOpen((v) => !v)}
                onSwitchDevice={handleSwitchDevice}
                onEnd={handleEnd}
              />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
