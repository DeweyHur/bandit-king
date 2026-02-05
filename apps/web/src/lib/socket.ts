import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@bk/shared';
import { getOrCreateClientId } from './clientId';

export function createSocket(params: { serverUrl: string }): Socket<ServerToClientEvents, ClientToServerEvents> {
  const clientId = getOrCreateClientId();

  return io(params.serverUrl, {
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    auth: { clientId }
  });
}
