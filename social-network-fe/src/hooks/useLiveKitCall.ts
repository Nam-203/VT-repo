'use client';

import * as React from 'react';
import type { Room, RemoteParticipant, Track } from 'livekit-client';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  acceptCall as acceptCallAction,
  endCall as endCallAction,
  setCallConnectionState,
  setCallCredentials,
  setNetworkQuality,
  setParticipants,
  setPinnedParticipant,
  toggleCamera,
  toggleMute,
  toggleScreenShare,
  type NetworkQualityLevel,
} from '@/store/slices/call.slice';
import { socialService } from '@/services/social.service';

export function formatCallDuration(startedAt: number | null): string {
  if (!startedAt) return '00:00';
  const totalSeconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const mm = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const ss = String(totalSeconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function mapQuality(raw: string): NetworkQualityLevel {
  if (raw === 'excellent') return 'excellent';
  if (raw === 'good') return 'good';
  if (raw === 'poor' || raw === 'lost') return 'poor';
  return 'unknown';
}

export function useLiveKitCall() {
  const dispatch = useAppDispatch();
  const call = useAppSelector((s) => s.call);
  const {
    phase,
    callId,
    callType,
    livekitUrl,
    livekitToken,
    muted,
    cameraOn,
    screenSharing,
    pinnedParticipantId,
    participants,
  } = call;

  const [, setTick] = React.useState(0);
  const [fullscreen, setFullscreen] = React.useState(false);
  const [devicesOpen, setDevicesOpen] = React.useState(false);
  const [audioDevices, setAudioDevices] = React.useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = React.useState<MediaDeviceInfo[]>([]);
  const [hasVideoTrack, setHasVideoTrack] = React.useState(false);
  const roomRef = React.useRef<Room | null>(null);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mediaContainerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (phase !== 'active') return;
    const timer = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  React.useEffect(() => {
    if (phase !== 'active' || !callId || livekitToken) return;
    if (callId.startsWith('preview-') || callId.startsWith('pending-')) {
      dispatch(setCallConnectionState('connected'));
      return;
    }

    let cancelled = false;
    dispatch(setCallConnectionState('connecting'));
    socialService
      .getCallToken(callId)
      .then((res) => {
        if (cancelled) return;
        if (res.data?.url && res.data?.token) {
          dispatch(
            setCallCredentials({
              url: res.data.url,
              token: res.data.token,
              roomName: res.data.roomName,
            })
          );
        } else {
          dispatch(setCallConnectionState('connected'));
        }
      })
      .catch(() => {
        if (!cancelled) dispatch(setCallConnectionState('failed'));
      });

    return () => {
      cancelled = true;
    };
  }, [phase, callId, livekitToken, dispatch]);

  React.useEffect(() => {
    if (phase !== 'active' || !livekitUrl || !livekitToken) return;
    let disposed = false;

    const connectRoom = async () => {
      const { Room, RoomEvent } = await import('livekit-client');
      if (disposed) return;

      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;

      const syncParticipants = () => {
        const remoteList = Array.from(room.remoteParticipants.values()).map(
          (p: RemoteParticipant) => ({
            id: p.identity,
            name: p.name || p.identity,
            muted: !p.isMicrophoneEnabled,
            cameraOn: p.isCameraEnabled,
          })
        );
        dispatch(
          setParticipants([
            {
              id: 'self',
              name: 'Bạn',
              muted: !room.localParticipant.isMicrophoneEnabled,
              cameraOn: room.localParticipant.isCameraEnabled,
              isLocal: true,
            },
            ...remoteList,
          ])
        );
      };

      const attachTrack = (track: Track) => {
        if (track.kind !== 'audio' && track.kind !== 'video') return;
        const host = mediaContainerRef.current;
        if (!host) return;
        if (track.sid && host.querySelector(`[data-track-sid="${track.sid}"]`)) return;
        const el = track.attach();
        el.dataset.trackSid = track.sid ?? '';
        if (track.kind === 'video') {
          el.className = 'h-full w-full rounded-2xl bg-black object-cover';
          setHasVideoTrack(true);
        }
        host.appendChild(el);
      };

      const syncVideoCount = () => {
        setHasVideoTrack(Boolean(mediaContainerRef.current?.querySelector('video')));
      };

      room.on(RoomEvent.Connected, () => {
        dispatch(setCallConnectionState('connected'));
        syncParticipants();
      });
      room.on(RoomEvent.Reconnecting, () => dispatch(setCallConnectionState('reconnecting')));
      room.on(RoomEvent.Reconnected, () => dispatch(setCallConnectionState('connected')));
      room.on(RoomEvent.Disconnected, () => {
        setHasVideoTrack(false);
        dispatch(setCallConnectionState('idle'));
      });
      room.on(RoomEvent.ParticipantConnected, syncParticipants);
      room.on(RoomEvent.ParticipantDisconnected, syncParticipants);
      room.on(RoomEvent.TrackSubscribed, (track) => attachTrack(track));
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((el) => el.remove());
        syncVideoCount();
      });
      room.on(RoomEvent.LocalTrackPublished, (pub) => {
        if (pub.track) attachTrack(pub.track);
      });
      room.on(RoomEvent.LocalTrackUnpublished, (pub) => {
        pub.track?.detach().forEach((el) => el.remove());
        syncVideoCount();
      });
      room.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
        if (participant.isLocal) {
          dispatch(setNetworkQuality(mapQuality(String(quality))));
        }
      });

      await room.connect(livekitUrl, livekitToken);
      await room.localParticipant.setMicrophoneEnabled(!muted);
      if (callType === 'VIDEO') {
        await room.localParticipant.setCameraEnabled(cameraOn);
      }

      const [mics, cams] = await Promise.all([
        Room.getLocalDevices('audioinput').catch(() => []),
        Room.getLocalDevices('videoinput').catch(() => []),
      ]);
      if (!disposed) {
        setAudioDevices(mics);
        setVideoDevices(cams);
      }
      syncParticipants();
    };

    connectRoom().catch(() => {
      if (!disposed) dispatch(setCallConnectionState('failed'));
    });

    return () => {
      disposed = true;
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, livekitUrl, livekitToken]);

  const handleToggleMute = async () => {
    const nextMuted = !muted;
    dispatch(toggleMute());
    await roomRef.current?.localParticipant.setMicrophoneEnabled(!nextMuted).catch(() => undefined);
  };
  const handleToggleCamera = async () => {
    const nextCamera = !cameraOn;
    dispatch(toggleCamera());
    await roomRef.current?.localParticipant.setCameraEnabled(nextCamera).catch(() => undefined);
  };
  const handleToggleScreenShare = async () => {
    const nextShare = !screenSharing;
    dispatch(toggleScreenShare());
    await roomRef.current?.localParticipant.setScreenShareEnabled(nextShare).catch(() => undefined);
  };
  const handleSwitchDevice = async (kind: 'audioinput' | 'videoinput', deviceId: string) => {
    await roomRef.current?.switchActiveDevice(kind, deviceId).catch(() => undefined);
  };
  const handleToggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen().catch(() => undefined);
      setFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => undefined);
      setFullscreen(false);
    }
  };
  const handleEnd = async () => {
    roomRef.current?.disconnect();
    roomRef.current = null;
    if (callId && !callId.startsWith('preview-') && !callId.startsWith('pending-')) {
      await socialService.endCall(callId).catch(() => undefined);
    }
    dispatch(endCallAction());
  };
  const handleReject = async () => {
    if (callId) await socialService.rejectCall(callId).catch(() => undefined);
    dispatch(endCallAction());
  };
  const handleAccept = async () => {
    if (callId) {
      const res = await socialService.acceptCall(callId).catch(() => null);
      if (res?.data?.url && res.data.token && res.data.roomName) {
        dispatch(setCallCredentials({ url: res.data.url, token: res.data.token, roomName: res.data.roomName }));
      }
    }
    dispatch(acceptCallAction());
  };
  const togglePin = (id: string) => dispatch(setPinnedParticipant(pinnedParticipantId === id ? null : id));
  const orderedParticipants = pinnedParticipantId
    ? [...participants].sort((a, b) => (a.id === pinnedParticipantId ? -1 : b.id === pinnedParticipantId ? 1 : 0))
    : participants;

  return {
    ...call, orderedParticipants, hasVideoTrack, fullscreen, devicesOpen, setDevicesOpen,
    audioDevices, videoDevices, containerRef, mediaContainerRef,
    handleToggleMute, handleToggleCamera, handleToggleScreenShare, handleSwitchDevice,
    handleToggleFullscreen, handleEnd, handleReject, handleAccept, togglePin,
  };
}
