import { io } from 'socket.io-client';

let socketInstance = null;

export function connectSocket() {
  if (socketInstance) return socketInstance;
  const url = import.meta.env.VITE_SOCKET_URL || undefined;
  socketInstance = io(url, {
    withCredentials: true,
    transports: ['websocket', 'polling'],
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
