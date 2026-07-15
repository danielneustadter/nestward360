import { io, Socket } from 'socket.io-client';
import { getTokens } from './api';
import { API_URL } from './config';

let socket: Socket | null = null;

export async function connectSocket(): Promise<Socket> {
  if (socket?.connected) return socket;
  socket?.disconnect();
  const { access } = await getTokens();
  socket = io(API_URL, { transports: ['websocket'], auth: { token: access } });
  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

/** Ask the server to re-sync circle rooms (after join/leave). */
export function syncRooms() {
  socket?.emit('rooms:sync');
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
