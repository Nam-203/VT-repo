'use client';

import * as React from 'react';
import type { Room } from 'livekit-client';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  acceptCall as acceptCallAction,
  endCall as endCallAction,
  setCallConnectionState,
  setCallCredentials,
  setCameraOn,
  setMuted,
  setNetworkQuality,
  setParticipants,
  setPinnedParticipant,
  setScreenSharing,
} from '@/store/slices/call.slice';
import { connectLiveKitRoom } from '@/lib/realtime/livekit-room';
import { useToast } from '@/hooks/useToast';
import { socialService } from '@/services/social.service';

export function formatCallDuration(startedAt: number | null): string {
  if (!startedAt) return '00:00';
  const totalSeconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const mm = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const ss = String(totalSeconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function useLiveKitCall() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const call = useAppSelector((s) => s.call);
  const {
    phase, callId, callType, remoteName, livekitUrl, livekitToken,
    muted, cameraOn, screenSharing, pinnedParticipantId, participants,
  } = call;

  const [, setTick] = React.useState(0);
  const [connectAttempt, setConnectAttempt] = React.useState(0);
  const [fullscreen, setFullscreen] = React.useState(false);
  const [devicesOpen, setDevicesOpen] = React.useState(false);
  const [audioDevices, setAudioDevices] = React.useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = React.useState<MediaDeviceInfo[]>([]);
  const [hasVideoTrack, setHasVideoTrack] = React.useState(false);
  const [hasScreenShare, setHasScreenShare] = React.useState(false);
  const roomRef = React.useRef<Room | null>(null);
  const acceptingRef = React.useRef(false);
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
  }, [phase, callId, livekitToken, connectAttempt, dispatch]);

  React.useEffect(() => {
    if (phase !== 'active' || !livekitUrl || !livekitToken) return;
    let disposed = false;
    const mediaHost = mediaContainerRef.current;

    connectLiveKitRoom({
      url: livekitUrl,
      token: livekitToken,
      remoteName,
      callType,
      initialMuted: muted,
      initialCameraOn: cameraOn,
      mediaHost,
      isDisposed: () => disposed,
      onConnectionState: (s) => dispatch(setCallConnectionState(s)),
      onNetworkQuality: (q) => dispatch(setNetworkQuality(q)),
      onParticipants: (list) => dispatch(setParticipants(list)),
      onMediaFlags: (flags) => {
        setHasVideoTrack(flags.hasVideo);
        setHasScreenShare(flags.hasScreenShare);
      },
      onMutedChange: (v) => dispatch(setMuted(v)),
      onCameraChange: (v) => dispatch(setCameraOn(v)),
      onScreenShareChange: (v) => dispatch(setScreenSharing(v)),
      onDevices: (mics, cams) => {
        setAudioDevices(mics);
        setVideoDevices(cams);
      },
      onMicUnavailable: () =>
        toast.info('Không mở được micro', 'Bạn vẫn có thể nghe và xem chia sẻ màn hình.'),
    })
      .then((room) => {
        if (room) roomRef.current = room;
      })
      .catch(() => {
        if (!disposed) dispatch(setCallConnectionState('failed'));
      });

    return () => {
      disposed = true;
      roomRef.current?.disconnect();
      roomRef.current = null;
      if (mediaHost) mediaHost.innerHTML = '';
      setHasVideoTrack(false);
      setHasScreenShare(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, livekitUrl, livekitToken, connectAttempt]);

  const handleToggleMute = async () => {
    const room = roomRef.current;
    if (!room || room.state !== 'connected') {
      toast.info('Chưa kết nối tới phòng gọi LiveKit');
      return;
    }
    const nextMuted = !muted;
    try {
      await room.localParticipant.setMicrophoneEnabled(!nextMuted);
      dispatch(setMuted(nextMuted));
    } catch {
      dispatch(setMuted(true));
      toast.error('Không bật được micro', 'Vui lòng kiểm tra quyền truy cập micro.');
    }
  };
  const handleToggleCamera = async () => {
    const room = roomRef.current;
    if (!room || room.state !== 'connected') {
      toast.info('Chưa kết nối tới phòng gọi LiveKit');
      return;
    }
    const nextCamera = !cameraOn;
    try {
      await room.localParticipant.setCameraEnabled(nextCamera);
      dispatch(setCameraOn(nextCamera));
    } catch {
      dispatch(setCameraOn(false));
      toast.error('Không bật được camera', 'Vui lòng kiểm tra thiết bị hoặc quyền camera.');
    }
  };
  const handleToggleScreenShare = async () => {
    const room = roomRef.current;
    if (!room || room.state !== 'connected') {
      toast.error('Chưa kết nối được LiveKit SFU', 'Vui lòng kết nối lại trước khi chia sẻ.');
      return;
    }
    const nextShare = !screenSharing;
    try {
      await room.localParticipant.setScreenShareEnabled(nextShare);
      dispatch(setScreenSharing(nextShare));
    } catch {
      dispatch(setScreenSharing(false));
      toast.info('Đã hủy hoặc không thể chia sẻ màn hình');
    }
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
    if (mediaContainerRef.current) mediaContainerRef.current.innerHTML = '';
    setHasVideoTrack(false);
    setHasScreenShare(false);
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
    if (acceptingRef.current) return;
    acceptingRef.current = true;
    try {
      if (callId) {
        const res = await socialService.acceptCall(callId).catch(() => null);
        if (res?.data?.url && res.data.token && res.data.roomName) {
          dispatch(setCallCredentials({ url: res.data.url, token: res.data.token, roomName: res.data.roomName }));
        }
      }
      dispatch(acceptCallAction());
    } finally {
      acceptingRef.current = false;
    }
  };
  const retryConnect = () => setConnectAttempt((n) => n + 1);
  const togglePin = (id: string) => dispatch(setPinnedParticipant(pinnedParticipantId === id ? null : id));
  const orderedParticipants = pinnedParticipantId
    ? [...participants].sort((a, b) => (a.id === pinnedParticipantId ? -1 : b.id === pinnedParticipantId ? 1 : 0))
    : participants;

  return {
    ...call, orderedParticipants, hasVideoTrack, hasScreenShare, fullscreen, devicesOpen, setDevicesOpen,
    audioDevices, videoDevices, containerRef, mediaContainerRef,
    handleToggleMute, handleToggleCamera, handleToggleScreenShare, handleSwitchDevice,
    handleToggleFullscreen, handleEnd, handleReject, handleAccept, retryConnect, togglePin,
  };
}
