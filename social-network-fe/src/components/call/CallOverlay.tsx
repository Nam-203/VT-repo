'use client';

import { AnimatePresence, motion } from 'motion/react';
import {
  Maximize2,
  Minimize2,
  MonitorUp,
  Phone,
  Pin,
  PinOff,
  RefreshCw,
  Video,
  Wifi,
} from 'lucide-react';
import { Avatar } from '@/components/ui';
import { formatCallDuration, useLiveKitCall } from '@/hooks/useLiveKitCall';
import { IncomingCallCard } from './IncomingCallCard';
import { OutgoingCallCard } from './OutgoingCallCard';
import { HeroAudioStage } from './HeroAudioStage';
import { CallControlsBar } from './CallControlsBar';
import { CallMiniParticipants } from './CallMiniParticipants';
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
    hasScreenShare,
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
    retryConnect,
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

  const isHeroAudio = !hasVideoTrack && orderedParticipants.length <= 2;
  const remoteParticipant = orderedParticipants.find((p) => !p.isLocal);
  const peerJoined = Boolean(remoteParticipant);
  const statusText =
    connectionState === 'failed'
      ? 'Chưa kết nối được SFU'
      : connectionState === 'connecting'
        ? 'Đang kết nối phòng gọi...'
        : connectionState === 'reconnecting'
          ? 'Đang kết nối lại...'
          : !peerJoined
            ? 'Đang chờ đối phương vào phòng...'
            : remoteParticipant?.muted
              ? 'Đối phương đang tắt micro'
              : 'Đang trò chuyện';

  return (
    <AnimatePresence>
      {phase !== 'idle' && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#04070e]/88 p-4 text-white backdrop-blur-lg"
        >
          {phase === 'incoming' ? (
            <IncomingCallCard
              remoteName={remoteName}
              callType={callType}
              onAccept={handleAccept}
              onReject={handleReject}
            />
          ) : phase === 'outgoing' ? (
            <OutgoingCallCard
              remoteName={remoteName}
              callType={callType}
              onCancel={handleEnd}
            />
          ) : (
            <div
              ref={containerRef}
              className="relative flex h-[min(calc(100dvh-2rem),740px)] max-h-[calc(100dvh-2rem)] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] bg-gradient-to-b from-[#101a30] via-[#0a1222] to-[#060a14] shadow-[0_28px_90px_rgba(0,0,0,0.72)] ring-1 ring-white/10"
            >
              {/* Soft ambient glow */}
              <div className="pointer-events-none absolute -top-28 left-1/2 h-80 w-96 -translate-x-1/2 rounded-full bg-blue-500/12 blur-[110px]" />
              <div className="pointer-events-none absolute -bottom-24 right-1/4 h-64 w-64 rounded-full bg-teal-500/10 blur-[100px]" />

              {/* Minimal floating header */}
              <div className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 px-6 py-4">
                <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ring-1',
                      callType === 'VIDEO'
                        ? 'bg-blue-500/15 text-blue-300 ring-blue-400/25'
                        : 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/25'
                    )}
                  >
                    {callType === 'VIDEO' ? (
                      <>
                        <Video className="h-3.5 w-3.5" /> Cuộc gọi Video
                      </>
                    ) : (
                      <>
                        <Phone className="h-3.5 w-3.5" /> Cuộc gọi Thoại
                      </>
                    )}
                  </span>
                  {hasScreenShare && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/18 px-3 py-1 text-[11px] font-semibold text-violet-300 ring-1 ring-violet-400/25">
                      <MonitorUp className="h-3.5 w-3.5" /> Đang chia sẻ màn hình
                    </span>
                  )}
                  <span className="text-xs font-medium text-white/55 tabular-nums">
                    {formatCallDuration(startedAt)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {connectionState === 'failed' && (
                    <button
                      type="button"
                      onClick={retryConnect}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-3 py-1 text-xs font-medium text-white shadow-md hover:bg-[#3b82f6] cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" /> Thử lại
                    </button>
                  )}
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-xs font-medium ring-1 ring-white/10',
                      connectionState === 'failed' || networkQuality === 'poor'
                        ? 'text-red-400'
                        : 'text-emerald-400'
                    )}
                  >
                    <Wifi className="h-3.5 w-3.5" /> {qualityLabel}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    aria-label="Toàn màn hình"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.07] text-white/80 ring-1 ring-white/10 transition hover:bg-white/15 hover:text-white cursor-pointer"
                  >
                    {fullscreen ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Call stage */}
              <div className="relative min-h-0 flex-1 overflow-auto px-5 pb-2">
                <div
                  ref={mediaContainerRef}
                  className={cn(
                    'absolute inset-x-5 inset-y-2 grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2',
                    hasVideoTrack ? 'z-20' : 'pointer-events-none z-0 opacity-0'
                  )}
                />
                {hasVideoTrack && (
                  <CallMiniParticipants participants={orderedParticipants} />
                )}

                {isHeroAudio ? (
                  <HeroAudioStage
                    remoteName={remoteName}
                    peerJoined={peerJoined}
                    connectionFailed={connectionState === 'failed'}
                    statusText={statusText}
                    muted={muted}
                  />
                ) : (
                  <div
                    className={cn(
                      'relative z-10 grid h-full min-h-0 gap-3',
                      hasVideoTrack && 'pointer-events-none opacity-0',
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
                            'relative flex min-h-0 flex-col items-center justify-center rounded-2xl bg-white/[0.04] p-5 backdrop-blur-sm transition',
                            isPinned
                              ? 'ring-2 ring-blue-500/60 sm:col-span-2'
                              : 'ring-1 ring-white/[0.08]'
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => togglePin(p.id)}
                            aria-label={isPinned ? 'Bỏ ghim' : 'Ghim người tham gia'}
                            className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white/75 ring-1 ring-white/10 transition hover:bg-black/60 hover:text-white cursor-pointer"
                          >
                            {isPinned ? (
                              <PinOff className="h-3.5 w-3.5" />
                            ) : (
                              <Pin className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <Avatar name={p.name} size="xl" className="h-20 w-20 text-xl ring-2 ring-white/15" />
                          <span className="mt-3.5 text-sm font-semibold text-white">{p.name}</span>
                          <span className="mt-1 text-xs text-white/55">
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
                )}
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
