import { $api } from "../lib/api/client.ts";

/**
 * 番組表ページ (番組表レイアウト・詳細のパネル) が共通で使う読み取りクエリ。
 * サービス・録画予約の 2 本をまとめて返す。番組は全量ダンプ (GET /programs,
 * ~24MB) を避けるためここには含めず、各ルートで slim 一覧 (useSlimPrograms)
 * か ID 指定の個別取得 (GET /programs/{id}) を使う。
 * `enabled: false` なら取得を始めない (取得済みのキャッシュは読む)。
 */
export function useProgramQueries(options: { enabled?: boolean } = {}) {
  const { enabled = true } = options;
  const services = $api.useQuery("get", "/services", undefined, { enabled });
  const recordingSchedules = $api.useQuery("get", "/recording/schedules", undefined, { enabled });
  return { services, recordingSchedules };
}
