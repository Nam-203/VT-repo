import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type CallPhase = 'idle' | 'outgoing' | 'incoming' | 'active';
export type ActiveCallType = 'AUDIO' | 'VIDEO';
export type CallConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'failed';
export type NetworkQualityLevel = 'excellent' | 'good' | 'poor' | 'unknown';

export interface CallParticipantView {
  id: string;
  name: string;
  avatar?: string | null;
  muted: boolean;
  cameraOn: boolean;
  isLocal?: boolean;
}

interface CallState {
  phase: CallPhase;
  callId: string | null;
  conversationId: string | null;
  roomName: string | null;
  livekitUrl: string | null;
  livekitToken: string | null;
  connectionState: CallConnectionState;
  networkQuality: NetworkQualityLevel;
  callType: ActiveCallType;
  remoteName: string;
  muted: boolean;
  cameraOn: boolean;
  screenSharing: boolean;
  pinnedParticipantId: string | null;
  startedAt: number | null;
  participants: CallParticipantView[];
}

const initialState: CallState = {
  phase: 'idle',
  callId: null,
  conversationId: null,
  roomName: null,
  livekitUrl: null,
  livekitToken: null,
  connectionState: 'idle',
  networkQuality: 'unknown',
  callType: 'AUDIO',
  remoteName: '',
  muted: false,
  cameraOn: true,
  screenSharing: false,
  pinnedParticipantId: null,
  startedAt: null,
  participants: [],
};

const callSlice = createSlice({
  name: 'call',
  initialState,
  reducers: {
    startOutgoing(
      state,
      action: PayloadAction<{
        callId: string;
        conversationId: string;
        callType: ActiveCallType;
        remoteName: string;
      }>
    ) {
      const { callId, conversationId, callType, remoteName } = action.payload;
      state.phase = 'outgoing';
      state.callId = callId;
      state.conversationId = conversationId;
      state.callType = callType;
      state.remoteName = remoteName;
      state.livekitUrl = null;
      state.livekitToken = null;
      state.roomName = null;
      state.connectionState = 'idle';
      state.networkQuality = 'unknown';
      state.muted = false;
      state.cameraOn = callType === 'VIDEO';
      state.screenSharing = false;
      state.pinnedParticipantId = null;
      state.startedAt = null;
      state.participants = [];
    },
    receiveIncoming(
      state,
      action: PayloadAction<{
        callId: string;
        conversationId: string;
        callType: ActiveCallType;
        remoteName: string;
      }>
    ) {
      const { callId, conversationId, callType, remoteName } = action.payload;
      state.phase = 'incoming';
      state.callId = callId;
      state.conversationId = conversationId;
      state.callType = callType;
      state.remoteName = remoteName;
      state.connectionState = 'idle';
      state.networkQuality = 'unknown';
      state.muted = false;
      state.cameraOn = callType === 'VIDEO';
      state.screenSharing = false;
      state.pinnedParticipantId = null;
      state.startedAt = null;
      state.participants = [];
    },
    acceptCall(state, action: PayloadAction<{ roomName?: string } | undefined>) {
      state.phase = 'active';
      state.connectionState = 'connecting';
      if (action.payload?.roomName) {
        state.roomName = action.payload.roomName;
      }
      state.startedAt = Date.now();
      state.participants = [
        {
          id: 'self',
          name: 'Bạn',
          muted: state.muted,
          cameraOn: state.cameraOn,
          isLocal: true,
        },
        {
          id: 'remote',
          name: state.remoteName,
          muted: false,
          cameraOn: state.callType === 'VIDEO',
        },
      ];
    },
    setCallCredentials(
      state,
      action: PayloadAction<{ url: string; token: string; roomName: string }>
    ) {
      state.livekitUrl = action.payload.url;
      state.livekitToken = action.payload.token;
      state.roomName = action.payload.roomName;
    },
    setCallConnectionState(state, action: PayloadAction<CallConnectionState>) {
      state.connectionState = action.payload;
    },
    setNetworkQuality(state, action: PayloadAction<NetworkQualityLevel>) {
      state.networkQuality = action.payload;
    },
    setPinnedParticipant(state, action: PayloadAction<string | null>) {
      state.pinnedParticipantId = action.payload;
    },
    setParticipants(state, action: PayloadAction<CallParticipantView[]>) {
      state.participants = action.payload;
    },
    toggleMute(state) {
      state.muted = !state.muted;
    },
    setMuted(state, action: PayloadAction<boolean>) {
      state.muted = action.payload;
    },
    toggleCamera(state) {
      state.cameraOn = !state.cameraOn;
    },
    setCameraOn(state, action: PayloadAction<boolean>) {
      state.cameraOn = action.payload;
    },
    toggleScreenShare(state) {
      state.screenSharing = !state.screenSharing;
    },
    setScreenSharing(state, action: PayloadAction<boolean>) {
      state.screenSharing = action.payload;
    },
    endCall() {
      return initialState;
    },
  },
});

export const {
  startOutgoing,
  receiveIncoming,
  acceptCall,
  setCallCredentials,
  setCallConnectionState,
  setNetworkQuality,
  setPinnedParticipant,
  setParticipants,
  toggleMute,
  setMuted,
  toggleCamera,
  setCameraOn,
  toggleScreenShare,
  setScreenSharing,
  endCall,
} = callSlice.actions;
export default callSlice.reducer;
