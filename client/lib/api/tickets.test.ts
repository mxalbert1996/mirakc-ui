import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchStreamTicket, withTicketParam } from "./tickets.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchStreamTicket", () => {
  it("ticket が返れば POST /api/auth/ticket の値を使う", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(Response.json({ ticket: "abc123" })));
    vi.stubGlobal("fetch", fetchMock);

    expect(await fetchStreamTicket()).toBe("abc123");
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/ticket", { method: "POST" });
  });

  it("認証無効 (ticket: null)・非 200・通信失敗は null", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({ ticket: null }))),
    );
    expect(await fetchStreamTicket()).toBeNull();

    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("ng", { status: 500 }))),
    );
    expect(await fetchStreamTicket()).toBeNull();

    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("network"))),
    );
    expect(await fetchStreamTicket()).toBeNull();
  });
});

describe("withTicketParam", () => {
  it("ticket が null なら URL を変えない", () => {
    expect(withTicketParam("/api/comments/services/1/stream", null)).toBe(
      "/api/comments/services/1/stream",
    );
  });

  it("既存クエリがあれば & で、無ければ ? で ticket を付ける", () => {
    expect(withTicketParam("/api/comments/services/1/stream", "t 1")).toBe(
      "/api/comments/services/1/stream?ticket=t%201",
    );
    expect(withTicketParam("/api/transcode/services/1?audioTrack=0&quality=720p", "t1")).toBe(
      "/api/transcode/services/1?audioTrack=0&quality=720p&ticket=t1",
    );
  });
});
