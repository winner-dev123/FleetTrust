"use client";

import type { SocketLike } from "@fleettrust/sdk";

/** The API's WebSocket address (`/v1/realtime`): https → wss, http → ws. */
export function realtimeUrl(apiUrl: string): string {
  return `${apiUrl.replace(/\/+$/, "").replace(/^http/i, "ws")}/v1/realtime`;
}

/** Wraps the browser's WebSocket in the small interface the shared realtime client uses. */
export function browserSocket(url: string): SocketLike {
  const ws = new WebSocket(url);
  const socket: SocketLike = {
    send: (data) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(data);
    },
    close: (code, reason) => {
      ws.close(code, reason);
    },
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
  };
  ws.onopen = () => socket.onopen?.();
  ws.onmessage = (event: MessageEvent) => socket.onmessage?.({ data: event.data });
  ws.onclose = (event) => socket.onclose?.({ code: event.code });
  ws.onerror = () => socket.onerror?.();
  return socket;
}
