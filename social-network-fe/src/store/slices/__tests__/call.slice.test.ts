import { describe, expect, it } from 'vitest';
import callReducer, {
  acceptCall,
  endCall,
  receiveIncoming,
  setCallCredentials,
  setNetworkQuality,
  setPinnedParticipant,
  startOutgoing,
  toggleCamera,
  toggleMute,
  toggleScreenShare,
} from '../call.slice';

describe('callSlice', () => {
  it('keeps outgoing calls in ringing state until accepted', () => {
    let state = callReducer(
      undefined,
      startOutgoing({
        callId: 'call-out-1',
        conversationId: 'conv-1',
        callType: 'AUDIO',
        remoteName: 'Lan Anh',
      })
    );
    expect(state.phase).toBe('outgoing');
    expect(state.startedAt).toBeNull();
    expect(state.livekitToken).toBeNull();
    expect(state.participants).toHaveLength(0);

    state = callReducer(state, acceptCall({ roomName: 'room-out' }));
    expect(state.phase).toBe('active');
    expect(state.startedAt).not.toBeNull();
    expect(state.roomName).toBe('room-out');

    state = callReducer(state, endCall());
    expect(state.phase).toBe('idle');
    expect(state.startedAt).toBeNull();
  });

  it('handles incoming -> accept -> credentials -> controls -> end lifecycle', () => {
    let state = callReducer(
      undefined,
      receiveIncoming({
        callId: 'call-1',
        conversationId: 'conv-1',
        callType: 'VIDEO',
        remoteName: 'Minh Nguyễn',
      })
    );
    expect(state.phase).toBe('incoming');

    state = callReducer(state, acceptCall({ roomName: 'room-xyz' }));
    expect(state.phase).toBe('active');
    expect(state.roomName).toBe('room-xyz');

    state = callReducer(
      state,
      setCallCredentials({
        url: 'wss://livekit.local',
        token: 'short-token',
        roomName: 'room-xyz',
      })
    );
    state = callReducer(state, toggleMute());
    state = callReducer(state, toggleCamera());
    state = callReducer(state, toggleScreenShare());
    state = callReducer(state, setPinnedParticipant('remote'));
    state = callReducer(state, setNetworkQuality('excellent'));

    expect(state.livekitUrl).toBe('wss://livekit.local');
    expect(state.muted).toBe(true);
    expect(state.cameraOn).toBe(false);
    expect(state.screenSharing).toBe(true);
    expect(state.pinnedParticipantId).toBe('remote');
    expect(state.networkQuality).toBe('excellent');

    state = callReducer(state, endCall());
    expect(state.phase).toBe('idle');
    expect(state.callId).toBeNull();
    expect(state.livekitToken).toBeNull();
  });
});
