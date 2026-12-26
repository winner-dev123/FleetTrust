import { describe, expect, it } from "vitest";

import { realtimeUrl } from "./realtime";

describe("realtime address", () => {
  it("uses wss for https APIs and ws for local http ones", () => {
    expect(realtimeUrl("https://api.fleettrust.example/")).toBe(
      "wss://api.fleettrust.example/v1/realtime",
    );
    expect(realtimeUrl("http://127.0.0.1:8787")).toBe("ws://127.0.0.1:8787/v1/realtime");
  });
});
