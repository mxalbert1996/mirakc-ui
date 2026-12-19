/**
 * 実況連携設定 API (/api/live-comment-settings) のクライアント。
 *
 * mirakc-ui 自身の Go サーバが提供するため mirakc の OpenAPI 由来の $api には
 * 含まれない。素の fetch を薄くラップする。型は共有スキーマ
 * (client/lib/shared/live-comment-settings.ts) を使う。
 */
import type {
  LiveCommentMapping,
  LiveCommentMappingInput,
} from "../shared/live-comment-settings.ts";
import { ensureOk } from "./internal.ts";

export type { LiveCommentMapping, LiveCommentMappingInput };

/** 割り当て一覧を取得する。 */
export async function fetchLiveCommentMappings(
  fetchFn: typeof fetch = fetch,
): Promise<LiveCommentMapping[]> {
  const res = await ensureOk(await fetchFn("/api/live-comment-settings"), "live-comment-settings");
  return await res.json();
}

/** 割り当てを追加する。 */
export async function addLiveCommentMapping(
  input: LiveCommentMappingInput,
  fetchFn: typeof fetch = fetch,
): Promise<LiveCommentMapping> {
  const res = await ensureOk(
    await fetchFn("/api/live-comment-settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
    "live-comment-settings",
  );
  return await res.json();
}

/** 割り当てを更新する (全項目上書き)。 */
export async function updateLiveCommentMapping(
  id: string,
  input: LiveCommentMappingInput,
  fetchFn: typeof fetch = fetch,
): Promise<LiveCommentMapping> {
  const res = await ensureOk(
    await fetchFn(`/api/live-comment-settings/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
    "live-comment-settings",
  );
  return await res.json();
}

/** 割り当てを削除する。 */
export async function removeLiveCommentMapping(
  id: string,
  fetchFn: typeof fetch = fetch,
): Promise<void> {
  const res = await ensureOk(
    await fetchFn(`/api/live-comment-settings/${encodeURIComponent(id)}`, { method: "DELETE" }),
    "live-comment-settings",
  );
  await res.body?.cancel();
}
