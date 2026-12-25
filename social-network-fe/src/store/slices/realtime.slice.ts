import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type RealtimeConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export interface UserPresenceState {
  isOnline: boolean;
  lastSeenAt?: string;
}

interface RealtimeState {
  connectionStatus: RealtimeConnectionStatus;
  unreadNotificationsCount: number;
  unreadMessagesCount: number;
  onlineUsers: Record<string, UserPresenceState>;
  typingByConversation: Record<string, string[]>;
}

const initialState: RealtimeState = {
  connectionStatus: 'disconnected',
  unreadNotificationsCount: 0,
  unreadMessagesCount: 0,
  onlineUsers: {},
  typingByConversation: {},
};

const realtimeSlice = createSlice({
  name: 'realtime',
  initialState,
  reducers: {
    setConnectionStatus(state, action: PayloadAction<RealtimeConnectionStatus>) {
      state.connectionStatus = action.payload;
    },
    setUnreadNotificationsCount(state, action: PayloadAction<number>) {
      state.unreadNotificationsCount = Math.max(0, action.payload);
    },
    incrementUnreadNotifications(state) {
      state.unreadNotificationsCount += 1;
    },
    setUnreadMessagesCount(state, action: PayloadAction<number>) {
      state.unreadMessagesCount = Math.max(0, action.payload);
    },
    incrementUnreadMessages(state) {
      state.unreadMessagesCount += 1;
    },
    setUserPresence(
      state,
      action: PayloadAction<{ userId: string; isOnline: boolean; lastSeenAt?: string }>
    ) {
      const { userId, isOnline, lastSeenAt } = action.payload;
      state.onlineUsers[userId] = { isOnline, lastSeenAt };
    },
    setTypingUser(
      state,
      action: PayloadAction<{ conversationId: string; userId: string; isTyping: boolean }>
    ) {
      const { conversationId, userId, isTyping } = action.payload;
      const current = state.typingByConversation[conversationId] ?? [];
      if (isTyping) {
        if (!current.includes(userId)) {
          state.typingByConversation[conversationId] = [...current, userId];
        }
      } else {
        const next = current.filter((id) => id !== userId);
        if (next.length === 0) {
          delete state.typingByConversation[conversationId];
        } else {
          state.typingByConversation[conversationId] = next;
        }
      }
    },
    resetRealtime() {
      return initialState;
    },
  },
});

export const {
  setConnectionStatus,
  setUnreadNotificationsCount,
  incrementUnreadNotifications,
  setUnreadMessagesCount,
  incrementUnreadMessages,
  setUserPresence,
  setTypingUser,
  resetRealtime,
} = realtimeSlice.actions;

export default realtimeSlice.reducer;
