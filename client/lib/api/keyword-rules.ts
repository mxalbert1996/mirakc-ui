/**
 * キーワード自動録画ルール API (/api/keyword-rules) のクライアント。
 *
 * mirakc-ui 自身の Go サーバが提供するため mirakc の OpenAPI 由来の $api には
 * 含まれない。素の fetch を薄くラップする。型は共有スキーマ
 * (client/lib/shared/keyword-rules.ts) を使う。
 */
import type { KeywordRule, KeywordRuleInput } from "../shared/keyword-rules.ts";
import { ensureOk } from "./internal.ts";

export type { KeywordRule, KeywordRuleInput };

/** ルール一覧を取得する。 */
export async function fetchKeywordRules(fetchFn: typeof fetch = fetch): Promise<KeywordRule[]> {
  const res = await ensureOk(await fetchFn("/api/keyword-rules"), "keyword-rules");
  return await res.json();
}

/** ルールを追加する。 */
export async function addKeywordRule(
  input: KeywordRuleInput,
  fetchFn: typeof fetch = fetch,
): Promise<KeywordRule> {
  const res = await ensureOk(
    await fetchFn("/api/keyword-rules", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
    "keyword-rules",
  );
  return await res.json();
}

/** ルールを更新する (有効/停止トグル含む全項目上書き)。 */
export async function updateKeywordRule(
  id: string,
  input: KeywordRuleInput,
  fetchFn: typeof fetch = fetch,
): Promise<KeywordRule> {
  const res = await ensureOk(
    await fetchFn(`/api/keyword-rules/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
    "keyword-rules",
  );
  return await res.json();
}

/** ルールを削除する。 */
export async function removeKeywordRule(id: string, fetchFn: typeof fetch = fetch): Promise<void> {
  const res = await ensureOk(
    await fetchFn(`/api/keyword-rules/${encodeURIComponent(id)}`, { method: "DELETE" }),
    "keyword-rules",
  );
  await res.body?.cancel();
}
