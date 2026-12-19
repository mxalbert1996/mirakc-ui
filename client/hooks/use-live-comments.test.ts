import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { toLiveComment, useLiveComments } from "./use-live-comments.ts";
import { formatHm } from "../lib/datetime.ts";
import type { CommentSourceId, SourceComment } from "../lib/shared/comments/types.ts";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json({ ticket: null }))),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

class FakeEventSource {
  static instances: FakeEventSource[] = [];

  listeners = new Map<string, Set<(event: MessageEvent) => void>>();
  onerror: ((event: Event) => void) | null = null;
  closed = false;
  readyState = 0;
  readonly url: string;

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(listener);
  }

  close() {
    this.closed = true;
  }

  emit(type: string, data: string) {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(new MessageEvent(type, { data }));
    }
  }
}

async function setup(serviceId: number | undefined, opts: { limit?: number } = {}) {
  FakeEventSource.instances = [];
  const createEventSource = (url: string) => new FakeEventSource(url) as unknown as EventSource;
  const view = renderHook(
    (props: { serviceId: number | undefined }) =>
      useLiveComments(props.serviceId, { createEventSource, ...opts }),
    { initialProps: { serviceId } },
  );
  if (serviceId !== undefined) {
    await waitFor(() => expect(FakeEventSource.instances.length).toBe(1));
  }
  return { view, instances: FakeEventSource.instances };
}

function commentOf(id: string, source: CommentSourceId, text: string): SourceComment {
  return { id, source, at: 1718240401_000, text };
}

describe("useLiveComments", async () => {
  it("認証チケットが返れば EventSource の URL に ticket を付ける", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({ ticket: "abc123" }))),
    );
    const { instances } = await setup(10);
    expect(instances[0].url).toBe("/api/comments/services/10/stream?ticket=abc123");
  });

  it("チケット取得中に unmount したら EventSource を開かない", async () => {
    let resolveFetch: (res: Response) => void = () => {};
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    FakeEventSource.instances = [];
    const createEventSource = (url: string) => new FakeEventSource(url) as unknown as EventSource;
    const view = renderHook(() => useLiveComments(10, { createEventSource }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    view.unmount();
    resolveFetch(Response.json({ ticket: "t1" }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(FakeEventSource.instances.length).toBe(0);
  });

  it("serviceId が無ければ接続しない", async () => {
    const { view, instances } = await setup(undefined);
    expect(instances.length).toBe(0);
    expect(view.result.current.status).toBe("idle");
  });

  it("接続を張った直後は connecting で、sources が届いたら connected", async () => {
    const { view, instances } = await setup(10);
    expect(view.result.current.status).toBe("connecting");
    act(() => {
      instances[0].emit("sources", JSON.stringify(["nicolive"]));
    });
    expect(view.result.current.status).toBe("connected");
  });

  it("エラーで disconnected、sources の再送で connected に戻る", async () => {
    const { view, instances } = await setup(10);
    act(() => {
      instances[0].emit("sources", JSON.stringify(["nicolive"]));
    });
    act(() => {
      instances[0].onerror?.(new Event("error"));
    });
    expect(view.result.current.status).toBe("disconnected");
    act(() => {
      instances[0].emit("sources", JSON.stringify(["nicolive"]));
    });
    expect(view.result.current.status).toBe("connected");
  });

  it("CLOSED の error は failed、CONNECTING の error は disconnected", async () => {
    const { view, instances } = await setup(10);
    act(() => {
      instances[0].readyState = 2;
      instances[0].onerror?.(new Event("error"));
    });
    expect(view.result.current.status).toBe("failed");

    const second = await setup(10);
    act(() => {
      second.instances[0].readyState = 0;
      second.instances[0].onerror?.(new Event("error"));
    });
    expect(second.view.result.current.status).toBe("disconnected");
  });

  it("failed から reconnect で connecting、sources で connected", async () => {
    const { view, instances } = await setup(10);
    act(() => {
      instances[0].readyState = 2;
      instances[0].onerror?.(new Event("error"));
    });
    act(() => {
      view.result.current.reconnect();
    });
    await waitFor(() => expect(instances.length).toBe(2));
    expect(view.result.current.status).toBe("connecting");
    act(() => {
      instances[1].emit("sources", JSON.stringify(["nicolive"]));
    });
    expect(view.result.current.status).toBe("connected");
  });

  it("同じ id のコメントは 1 件だけ積む (reconnect の後の送り直しも)", async () => {
    const { view, instances } = await setup(10);
    act(() => {
      instances[0].emit("comment", JSON.stringify(commentOf("a", "nicolive", "やあ")));
      instances[0].emit("comment", JSON.stringify(commentOf("a", "nicolive", "やあ")));
    });
    expect(view.result.current.comments.length).toBe(1);
    act(() => {
      view.result.current.reconnect();
    });
    await waitFor(() => expect(instances.length).toBe(2));
    act(() => {
      instances[1].emit("comment", JSON.stringify(commentOf("a", "nicolive", "やあ")));
      instances[1].emit("comment", JSON.stringify(commentOf("b", "nicolive", "次")));
    });
    expect(view.result.current.comments.map((c) => c.text)).toEqual(["やあ", "次"]);
  });

  it("reconnect は古い接続を閉じて新しい接続を開き、コメントを残す", async () => {
    const { view, instances } = await setup(10);
    act(() => {
      instances[0].emit("sources", JSON.stringify(["nicolive"]));
      instances[0].emit("comment", JSON.stringify(commentOf("a", "nicolive", "やあ")));
      instances[0].onerror?.(new Event("error"));
    });
    act(() => {
      view.result.current.reconnect();
    });
    await waitFor(() => expect(instances.length).toBe(2));
    expect(instances[0].closed).toBe(true);
    expect(instances.length).toBe(2);
    expect(instances[1].closed).toBe(false);
    expect(view.result.current.status).toBe("connecting");
    expect(view.result.current.comments.map((c) => c.text)).toEqual(["やあ"]);
  });

  it("古い接続のイベントは状態を書き換えない", async () => {
    const { view, instances } = await setup(10);
    act(() => {
      view.result.current.reconnect();
    });
    await waitFor(() => expect(instances.length).toBe(2));
    act(() => {
      instances[1].emit("sources", JSON.stringify(["nicolive"]));
    });
    act(() => {
      instances[0].emit("comment", JSON.stringify(commentOf("old", "nicolive", "old")));
      instances[0].emit("sources", JSON.stringify([]));
      instances[0].onerror?.(new Event("error"));
    });
    expect(view.result.current.status).toBe("connected");
    expect(view.result.current.comments).toEqual([]);
    expect(view.result.current.sources).toEqual(["nicolive"]);
  });

  it("unmount で接続を閉じる", async () => {
    const { view, instances } = await setup(10);
    view.unmount();
    expect(instances[0].closed).toBe(true);
  });

  it("一覧が limit 件に達していたら、先頭より古い時刻のコメントは足さない", async () => {
    const { view, instances } = await setup(10, { limit: 2 });
    const at = (id: string, t: number): SourceComment => ({
      ...commentOf(id, "nicolive", id),
      at: t,
    });
    act(() => {
      instances[0].emit("comment", JSON.stringify(at("b", 2000)));
      instances[0].emit("comment", JSON.stringify(at("c", 3000)));
      instances[0].emit("comment", JSON.stringify(at("a", 1000)));
    });
    expect(view.result.current.comments.map((c) => c.text)).toEqual(["b", "c"]);
  });

  it("一覧が埋まっていなければ、古い時刻のコメントも足す", async () => {
    const { view, instances } = await setup(10, { limit: 3 });
    const at = (id: string, t: number): SourceComment => ({
      ...commentOf(id, "nicolive", id),
      at: t,
    });
    act(() => {
      instances[0].emit("comment", JSON.stringify(at("b", 2000)));
      instances[0].emit("comment", JSON.stringify(at("a", 1000)));
    });
    expect(view.result.current.comments.map((c) => c.text)).toEqual(["b", "a"]);
  });

  it("comment を取得元付きの LiveComment に変換して積む", async () => {
    const { view, instances } = await setup(10);
    act(() => {
      instances[0].emit("sources", JSON.stringify(["nicolive"]));
      instances[0].emit("comment", JSON.stringify(commentOf("a", "nicolive", "やあ")));
    });
    expect(view.result.current.status).toBe("connected");
    expect(view.result.current.sources).toEqual(["nicolive"]);
    expect(view.result.current.comments).toEqual([
      {
        id: "nicolive:a",
        name: "",
        text: "やあ",
        at: 1718240401_000,
        time: formatHm(1718240401_000),
        me: false,
        source: "nicolive",
      },
    ]);
  });

  it("複数取得元のコメントをフィルタせず全て積む", async () => {
    const { view, instances } = await setup(10);
    act(() => {
      instances[0].emit("sources", JSON.stringify(["nicolive", "nx-jikkyo"]));
      instances[0].emit("comment", JSON.stringify(commentOf("a", "nicolive", "ニコ生")));
      instances[0].emit("comment", JSON.stringify(commentOf("b", "nx-jikkyo", "NX")));
    });
    expect(view.result.current.sources).toEqual(["nicolive", "nx-jikkyo"]);
    expect(view.result.current.comments.map((c) => c.text)).toEqual(["ニコ生", "NX"]);
  });

  it("sources が空なら実況非対応として切断する", async () => {
    const { view, instances } = await setup(10);
    act(() => {
      instances[0].emit("sources", JSON.stringify([]));
    });
    expect(view.result.current.status).toBe("unconfigured");
    expect(instances[0].closed).toBe(true);
  });

  it("sources 再送 (再接続) で接続を保ちコメントを捨てない", async () => {
    const { view, instances } = await setup(10);
    act(() => {
      instances[0].emit("sources", JSON.stringify(["nicolive"]));
      instances[0].emit("comment", JSON.stringify(commentOf("a", "nicolive", "やあ")));
    });
    act(() => {
      instances[0].emit("sources", JSON.stringify(["nicolive", "nx-jikkyo"]));
    });
    expect(view.result.current.status).toBe("connected");
    expect(view.result.current.sources).toEqual(["nicolive", "nx-jikkyo"]);
    expect(view.result.current.comments.map((c) => c.text)).toEqual(["やあ"]);
  });

  it("serviceId が変わったら接続し直してコメントを捨てる", async () => {
    const { view, instances } = await setup(10);
    act(() => {
      instances[0].emit("sources", JSON.stringify(["nicolive"]));
      instances[0].emit("comment", JSON.stringify(commentOf("a", "nicolive", "old")));
    });
    expect(view.result.current.comments.length).toBe(1);

    view.rerender({ serviceId: 20 });
    await waitFor(() => expect(instances.length).toBe(2));
    expect(instances[0].closed).toBe(true);
    expect(instances.length).toBe(2);
    expect(view.result.current.comments).toEqual([]);
  });
});

describe("toLiveComment", async () => {
  it("source を保持する", async () => {
    expect(toLiveComment(commentOf("x", "nicolive", "t")).source).toBe("nicolive");
  });

  it("at を詰める", async () => {
    expect(toLiveComment(commentOf("x", "nicolive", "t")).at).toBe(1718240401_000);
  });
});
