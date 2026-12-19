/**
 * 通知設定 API (/api/notification-settings) のクライアント。
 *
 * mirakc-ui 自身の Go サーバが提供するため mirakc の OpenAPI 由来の $api には
 * 含まれない。素の fetch を薄くラップする。Discord の Incoming Webhook だけで
 * 通知し、設定は GET の応答に Webhook URL も含めて返る。
 */
import type { NotificationSettings } from "../shared/notification-settings.ts";
import { ensureOk } from "./internal.ts";

export type { NotificationSettings };

/** 設定を取得する (未保存なら既定値が返る)。 */
export async function fetchNotificationSettings(
  fetchFn: typeof fetch = fetch,
): Promise<NotificationSettings> {
  const res = await ensureOk(await fetchFn("/api/notification-settings"), "notification-settings");
  return await res.json();
}

/** 設定を保存する (全上書き)。 */
export async function saveNotificationSettings(
  settings: NotificationSettings,
  fetchFn: typeof fetch = fetch,
): Promise<NotificationSettings> {
  const res = await ensureOk(
    await fetchFn("/api/notification-settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(settings),
    }),
    "notification-settings",
  );
  return await res.json();
}

/** 入力中の webhookUrl で Discord へテスト通知を送る。失敗は throw。 */
export async function sendTestDiscord(
  target: { webhookUrl: string },
  fetchFn: typeof fetch = fetch,
): Promise<void> {
  const res = await ensureOk(
    await fetchFn("/api/notification-settings/test/discord", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(target),
    }),
    "notification-settings",
  );
  await res.body?.cancel();
}
