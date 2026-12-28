import { io } from 'socket.io-client';

let socketInstance = null;

export function connectSocket() {
  if (socketInstance) return socketInstance;
  const rawSocketUrl = (import.meta.env.VITE_SOCKET_URL || '').trim().replace(/\/+$/, '');
  const url = rawSocketUrl || undefined;
  socketInstance = io(url, {
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 8000,
    timeout: 20000,
  });
  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

export function getSocket() {
  return socketInstance;
}
