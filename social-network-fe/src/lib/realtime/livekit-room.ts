import type { RemoteParticipant, Room, Track, TrackPublication } from 'livekit-client';
import {
  attachLiveKitTrack,
  countHostVideoState,
  detachLiveKitTrack,
  resolveLiveKitUrl,
} from './livekit-media';
import type {
  CallConnectionState,
  CallParticipantView,
  NetworkQualityLevel,
} from '@/store/slices/call.slice';

function mapQuality(raw: string): NetworkQualityLevel {
  if (raw === 'excellent') return 'excellent';
  if (raw === 'good') return 'good';
  if (raw === 'poor' || raw === 'lost') return 'poor';
  return 'unknown';
}

export interface ConnectLiveKitCallbacks {
  url: string;
  token: string;
  remoteName: string;
  callType: 'AUDIO' | 'VIDEO';
  initialMuted: boolean;
  initialCameraOn: boolean;
  mediaHost: HTMLDivElement | null;
  isDisposed: () => boolean;
  onConnectionState: (state: CallConnectionState) => void;
  onNetworkQuality: (quality: NetworkQualityLevel) => void;
  onParticipants: (participants: CallParticipantView[]) => void;
  onMediaFlags: (flags: { hasVideo: boolean; hasScreenShare: boolean }) => void;
  onMutedChange: (muted: boolean) => void;
  onCameraChange: (cameraOn: boolean) => void;
  onScreenShareChange: (sharing: boolean) => void;
  onDevices: (mics: MediaDeviceInfo[], cams: MediaDeviceInfo[]) => void;
  onMicUnavailable: () => void;
}

export async function connectLiveKitRoom(
  cb: ConnectLiveKitCallbacks
): Promise<Room | null> {
  const { Room, RoomEvent, Track } = await import('livekit-client');
  if (cb.isDisposed()) return null;

  const room = new Room({
    adaptiveStream: true,
    dynacast: true,
    audioCaptureDefaults: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const syncMediaFlags = () => cb.onMediaFlags(countHostVideoState(cb.mediaHost));

  const syncParticipants = () => {
    const remoteList = Array.from(room.remoteParticipants.values()).map(
      (p: RemoteParticipant) => ({
        id: p.identity,
        name: p.name || cb.remoteName || p.identity,
        muted: !p.isMicrophoneEnabled,
        cameraOn: p.isCameraEnabled,
      })
    );
    cb.onParticipants([
      {
        id: 'self',
        name: 'Bạn',
        muted: !room.localParticipant.isMicrophoneEnabled,
        cameraOn: room.localParticipant.isCameraEnabled,
        isLocal: true,
      },
      ...remoteList,
    ]);
  };

  const handleTrackAttach = (
    track: Track,
    isLocal: boolean,
    ownerLabel: string
  ) => {
    if (!cb.mediaHost) return;
    const isScreenShare =
      track.source === Track.Source.ScreenShare ||
      track.source === Track.Source.ScreenShareAudio;
    const label = isScreenShare
      ? isLocal
        ? 'Màn hình bạn đang chia sẻ'
        : `Màn hình của ${ownerLabel}`
      : ownerLabel;
    attachLiveKitTrack(cb.mediaHost, track, { isLocal, isScreenShare, label });
    syncMediaFlags();
  };

  const handleTrackDetach = (track: Track) => {
    cb.onMediaFlags(detachLiveKitTrack(cb.mediaHost, track));
  };

  room.on(RoomEvent.Connected, () => {
    cb.onConnectionState('connected');
    syncParticipants();
  });
  room.on(RoomEvent.Reconnecting, () => cb.onConnectionState('reconnecting'));
  room.on(RoomEvent.Reconnected, () => cb.onConnectionState('connected'));
  room.on(RoomEvent.Disconnected, () => {
    cb.onMediaFlags({ hasVideo: false, hasScreenShare: false });
    cb.onConnectionState('idle');
  });
  room.on(RoomEvent.ParticipantConnected, syncParticipants);
  room.on(RoomEvent.ParticipantDisconnected, syncParticipants);
  room.on(RoomEvent.TrackSubscribed, (track, _pub, participant) => {
    handleTrackAttach(track, false, participant.name || cb.remoteName || 'Đối phương');
  });
  room.on(RoomEvent.TrackUnsubscribed, (track) => handleTrackDetach(track));
  room.on(RoomEvent.LocalTrackPublished, (pub: TrackPublication) => {
    if (pub.track && pub.track.kind === 'video') {
      handleTrackAttach(pub.track, true, 'Bạn');
    }
  });
  room.on(RoomEvent.LocalTrackUnpublished, (pub: TrackPublication) => {
    if (pub.track) handleTrackDetach(pub.track);
    if (pub.source === Track.Source.ScreenShare) {
      cb.onScreenShareChange(false);
    }
  });
  room.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
    if (participant.isLocal) {
      cb.onNetworkQuality(mapQuality(String(quality)));
    }
  });

  await room.connect(resolveLiveKitUrl(cb.url), cb.token);
  if (cb.isDisposed()) {
    await room.disconnect();
    return null;
  }

  // Attach any already-subscribed tracks (e.g. peer started screen share before we joined)
  room.remoteParticipants.forEach((participant) => {
    participant.trackPublications.forEach((pub) => {
      if (pub.track && pub.isSubscribed) {
        handleTrackAttach(
          pub.track,
          false,
          participant.name || cb.remoteName || 'Đối phương'
        );
      }
    });
  });

  // Isolate mic/camera hardware errors so SFU connection stays alive for audio/screen-share
  await room.localParticipant.setMicrophoneEnabled(!cb.initialMuted).catch(() => {
    if (!cb.isDisposed()) {
      cb.onMutedChange(true);
      cb.onMicUnavailable();
    }
  });
  if (cb.callType === 'VIDEO') {
    await room.localParticipant.setCameraEnabled(cb.initialCameraOn).catch(() => {
      if (!cb.isDisposed()) cb.onCameraChange(false);
    });
  }

  const [mics, cams] = await Promise.all([
    Room.getLocalDevices('audioinput').catch(() => []),
    Room.getLocalDevices('videoinput').catch(() => []),
  ]);
  if (!cb.isDisposed()) {
    cb.onDevices(mics, cams);
  }
  syncParticipants();
  return room;
}
