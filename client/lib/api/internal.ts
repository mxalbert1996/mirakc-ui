/**
 * mirakc-ui 自身の内部 API (/api 配下) のヘルパ。このサーバーは Go (server-go)
 * なので Hono RPC の型は持たず、各 API クライアントが素の fetch を薄くラップする。
 */

/** 成功 (ok: true) の応答だけに型を絞る。失敗は `${label} api failed: <status>` で throw。 */
export async function ensureOk(res: Response, label: string): Promise<Response> {
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`${label} api failed: ${res.status}`);
  }
  return res;
}
