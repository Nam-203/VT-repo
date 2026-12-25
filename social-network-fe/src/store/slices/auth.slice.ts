import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface AuthUserProfile {
  userId?: string;
  id?: string;
  email?: string;
  username?: string;
  displayName?: string;
  name?: string;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  bio?: string | null;
  website?: string | null;
  location?: string | null;
  isPrivate?: boolean;
  dmPrivacy?: 'EVERYONE' | 'FOLLOWING' | 'NONE';
  isTwoFactorEnabled?: boolean;
  followersCount?: number;
  followingCount?: number;
  postsCount?: number;
  roles?: Array<{ name: string; isAdmin?: boolean }>;
}

export interface AuthState {
  user: AuthUserProfile | null;
  /** In-memory only — NEVER persisted to localStorage (HttpOnly cookies remain primary). */
  accessToken: string | null;
  isAuthenticated: boolean;
  initialized: boolean;
}

const initialState: AuthState = {
  user: null,
  accessToken: null,
  isAuthenticated: false,
  initialized: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuth(
      state,
      action: PayloadAction<{ user: AuthUserProfile | null; accessToken?: string | null }>
    ) {
      state.user = action.payload.user;
      if (action.payload.accessToken !== undefined) {
        state.accessToken = action.payload.accessToken;
      }
      state.isAuthenticated = Boolean(action.payload.user);
      state.initialized = true;
    },
    setAccessToken(state, action: PayloadAction<string | null>) {
      state.accessToken = action.payload;
    },
    clearAuth(state) {
      state.user = null;
      state.accessToken = null;
      state.isAuthenticated = false;
      state.initialized = true;
    },
  },
});

export const { setAuth, setAccessToken, clearAuth } = authSlice.actions;
export default authSlice.reducer;
