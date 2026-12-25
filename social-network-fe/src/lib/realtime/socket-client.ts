'use client';

import { io, type Socket } from 'socket.io-client';
import { clientEnv } from '@/lib/env';
import { getClientStore } from '@/store';
import type { ClientToServerEvents, ServerToClientEvents } from './socket-events';

export type RealtimeSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socketInstance: RealtimeSocket | null = null;

function createSocket(): RealtimeSocket {
  return io(clientEnv.NEXT_PUBLIC_WS_URL, {
    withCredentials: true,
    autoConnect: false,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 15_000,
    auth: (cb) => {
      const token = getClientStore()?.getState().auth.accessToken;
      cb(token ? { token } : {});
    },
  });
}

export function getRealtimeSocket(): RealtimeSocket | null {
  if (typeof window === 'undefined') return null;
  if (!socketInstance) {
    socketInstance = createSocket();
  }
  return socketInstance;
}

export function connectRealtimeSocket(): RealtimeSocket | null {
  const socket = getRealtimeSocket();
  if (!socket) return null;
  if (!socket.connected) {
    socket.connect();
  }
  return socket;
}

export function disconnectRealtimeSocket(): void {
  if (!socketInstance) return;
  socketInstance.removeAllListeners();
  socketInstance.disconnect();
  socketInstance = null;
}
