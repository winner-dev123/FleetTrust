import { describe, expect, it } from "vitest";

import { RealtimeClient, type SocketLike, TYPING_SEND_MS } from "./realtime.js";

const CONVERSATION = "0190c000-0000-7000-8000-00000000c001";
const OTHER = "0190c000-0000-7000-8000-00000000c002";

class FakeSocket implements SocketLike {
  readonly sent: Record<string, unknown>[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  close() {
    this.onclose = null;
  }
  frame(value: unknown) {
    this.onmessage?.({ data: JSON.stringify(value) });
  }
}

async function live(options: { now: () => number; typing: [string, string | null][] }) {
  const socket = new FakeSocket();
  const client = new RealtimeClient({
    url: "wss://api.example.test/v1/realtime",
    token: () => Promise.resolve("token-token-token-token"),
    createSocket: () => socket,
    onMessage: () => undefined,
    onTyping: (conversationId, name) => options.typing.push([conversationId, name]),
    now: options.now,
  });
  client.watch(CONVERSATION, 0);
  socket.onopen?.();
  await Promise.resolve();
  socket.frame({ type: "ready", userId: "u1" });
  return { client, socket };
}

describe("realtime typing", () => {
  it("sends typing only when live, for watched conversations, at most every few seconds", async () => {
    let now = 1_000;
    const typing: [string, string | null][] = [];
    const { client, socket } = await live({ now: () => now, typing });
    expect(client.isLive()).toBe(true);

    client.typing(CONVERSATION);
    client.typing(CONVERSATION);
    client.typing(OTHER);
    now += TYPING_SEND_MS - 1;
    client.typing(CONVERSATION);
    now += 1;
    client.typing(CONVERSATION);

    expect(socket.sent.filter((f) => f["type"] === "typing")).toEqual([
      { type: "typing", conversationId: CONVERSATION },
      { type: "typing", conversationId: CONVERSATION },
    ]);
  });

  it("reports others typing in watched conversations only", async () => {
    const typing: [string, string | null][] = [];
    const { socket } = await live({ now: () => 0, typing });
    socket.frame({ type: "typing", conversationId: CONVERSATION, name: null });
    socket.frame({ type: "typing", conversationId: OTHER, name: "Sam" });
    expect(typing).toEqual([[CONVERSATION, null]]);
  });

  it("does not send typing before the socket is ready", () => {
    const socket = new FakeSocket();
    const client = new RealtimeClient({
      url: "wss://api.example.test/v1/realtime",
      token: () => Promise.resolve("token-token-token-token"),
      createSocket: () => socket,
      onMessage: () => undefined,
    });
    client.watch(CONVERSATION, 0);
    client.typing(CONVERSATION);
    expect(socket.sent).toEqual([]);
    expect(client.isLive()).toBe(false);
  });
});
