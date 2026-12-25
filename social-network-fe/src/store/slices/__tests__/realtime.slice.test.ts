import { describe, expect, it } from 'vitest';
import realtimeReducer, {
  incrementUnreadNotifications,
  resetRealtime,
  setConnectionStatus,
  setTypingUser,
  setUnreadMessagesCount,
  setUnreadNotificationsCount,
  setUserPresence,
} from '../realtime.slice';

describe('realtimeSlice', () => {
  it('tracks connection status and unread counters', () => {
    let state = realtimeReducer(undefined, setConnectionStatus('connected'));
    state = realtimeReducer(state, setUnreadNotificationsCount(3));
    state = realtimeReducer(state, incrementUnreadNotifications());
    state = realtimeReducer(state, setUnreadMessagesCount(5));

    expect(state.connectionStatus).toBe('connected');
    expect(state.unreadNotificationsCount).toBe(4);
    expect(state.unreadMessagesCount).toBe(5);
  });

  it('tracks user presence and typing users per conversation', () => {
    let state = realtimeReducer(
      undefined,
      setUserPresence({ userId: 'u-1', isOnline: true })
    );
    state = realtimeReducer(
      state,
      setTypingUser({ conversationId: 'c-1', userId: 'u-1', isTyping: true })
    );
    state = realtimeReducer(
      state,
      setTypingUser({ conversationId: 'c-1', userId: 'u-1', isTyping: true })
    );

    expect(state.onlineUsers['u-1']?.isOnline).toBe(true);
    expect(state.typingByConversation['c-1']).toEqual(['u-1']);

    state = realtimeReducer(
      state,
      setTypingUser({ conversationId: 'c-1', userId: 'u-1', isTyping: false })
    );
    expect(state.typingByConversation['c-1']).toBeUndefined();
  });

  it('resets state on disconnect/logout', () => {
    let state = realtimeReducer(undefined, setUnreadNotificationsCount(10));
    state = realtimeReducer(state, resetRealtime());
    expect(state.unreadNotificationsCount).toBe(0);
    expect(state.connectionStatus).toBe('disconnected');
  });
});
