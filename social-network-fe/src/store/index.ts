import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/auth.slice';
import uiReducer from './slices/ui.slice';
import callReducer from './slices/call.slice';
import realtimeReducer from './slices/realtime.slice';

export function makeStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      ui: uiReducer,
      call: callReducer,
      realtime: realtimeReducer,
    },
    devTools: process.env.NODE_ENV !== 'production',
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

let clientStoreRef: AppStore | null = null;

export function bindClientStore(store: AppStore): void {
  clientStoreRef = store;
}

export function getClientStore(): AppStore | null {
  return clientStoreRef;
}
