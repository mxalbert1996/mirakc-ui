import { afterEach, describe, expect, it, vi } from "vitest";
import {
  HEVC_STORAGE_KEY,
  canPlayHevc,
  isHevcPreferred,
  setHevcPreferred,
  shouldRequestHevc,
} from "./hevc-preference.ts";

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("hevc-preference", () => {
  it("既定は HEVC 有効で、オフにすると保存し、オンで保存値を消す", () => {
    expect(isHevcPreferred()).toBe(true);
    setHevcPreferred(false);
    expect(localStorage.getItem(HEVC_STORAGE_KEY)).toBe("0");
    expect(isHevcPreferred()).toBe(false);
    setHevcPreferred(true);
    expect(localStorage.getItem(HEVC_STORAGE_KEY)).toBeNull();
    expect(isHevcPreferred()).toBe(true);
  });

  it("対応ブラウザかつ設定オンなら codec=hevc を要求する", () => {
    vi.stubGlobal("MediaSource", { isTypeSupported: () => true });
    expect(canPlayHevc()).toBe(true);
    expect(shouldRequestHevc()).toBe(true);
    setHevcPreferred(false);
    expect(shouldRequestHevc()).toBe(false);
  });

  it("非対応ブラウザでは設定に関わらず要求しない", () => {
    vi.stubGlobal("MediaSource", undefined);
    expect(canPlayHevc()).toBe(false);
    expect(shouldRequestHevc()).toBe(false);
  });
});
