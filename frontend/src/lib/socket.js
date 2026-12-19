/**
 * @fileoverview Singleton Socket.IO client accessor for real-time features.
 * Lazily opens a WebSocket-only connection authenticated with the current
 * access token and target `societyId`, reusing the socket while connected.
 */

import { io } from "socket.io-client";
import { getAccessToken, getSocketUrl } from "./api";

let globalSocket = null;

/**
 * Returns the shared Socket.IO client instance, creating a new connection if none
 * is currently connected. Returns `null` when no access token is available.
 * Note: while `globalSocket.connected` is true, the existing socket is returned
 * as-is even if `societyId` or the token has changed.
 * @param {string} [societyId] - Active society ID passed in the handshake auth payload.
 */
export function getSocket(societyId) {
  const token = getAccessToken();
  if (!token) return null;

  const socketUrl = getSocketUrl();
  if (globalSocket && globalSocket.connected) {
    return globalSocket;
  }

  globalSocket = io(socketUrl, {
    auth: { token, societyId },
    transports: ["websocket"],
  });

  return globalSocket;
}

const socketHelper = {
  getSocket,
};

export default socketHelper;
