# キーワード自動録画と Discord 通知

キーワード + 任意の期間・チャンネル・ジャンルで自動録画ルールを登録・管理し、定期ジョブが一致番組を自動予約する。録画イベント（登録・開始・終了・失敗・削除）は Discord へ通知する。

## 自動予約ジョブ

- `server-go/internal/keyword` の `Start` が返す Job。実行トリガは 4 系統:
  - 起動時に 1 回
  - **EPG 更新**: SSE の `epg.programs-updated` で `job.trigger()`。イベントはサービス単位でバーストし、SSE 接続直後にも全サービス分のスナップショットが届くため、**debounce（既定 60 秒）で 1 回の実行に畳む**。再接続時もスナップショットで自動的に再実行されるので、切断中の EPG 更新を取りこぼさない
  - **ルールの登録・更新**: `/api/keyword-rules` の POST / PUT 成功時に `onChanged` フックで `job.trigger()`（同じ debounce 経由。削除では発火しない — 予約の取り消しはしない仕様のため再実行で増える予約が無い）
  - フォールバックの定期実行: `KEYWORD_RECORDING_INTERVAL_MINUTES`（既定 60 分）間隔
- 実行中の再要求は完了後に 1 回へ畳む（並行実行で二重予約させない）。
- mirakc の `/programs`・`/services`・`/recording/schedules` を取得し、**有効ルール**に `matchesKeywordRule` で一致する**未予約・将来**の番組を `POST /recording/schedules` で予約する。チャンネル条件は (networkId, serviceId) → サービスの `channel.channel`（= MirakurunChannel.channel）の解決を経て判定。チャンネル配下の全サービスを横断して対象になる。
- 予約には tag `mirakc-ui:keyword` と `keyword:<キーワード>` を付ける。`contentPath` は手動予約と同じ `{YYYYMMDDhhmmss}_{programId}_{番組名}.m2ts`。
- 登録時の通知はキーワード・チャンネル名・放送時間入り（`notification.keyword.*`）。予約処理自体は通知設定に関係なく実行する。

## Discord 通知

- **設定**: `{ discordWebhookUrl, onSchedule, onStart, onEnd, onFail, onRemove }`（GET の応答・保存値とも同じ形、Webhook URL は平文）。イベントが 1 つでも有効なら有効な Discord Webhook URL が必須。PUT 入力は各項目省略可能（未指定は `""` / false）。型・検証・トグルキー一覧 `NOTIFICATION_EVENT_KEYS` は純粋共有モジュール `client/lib/shared/notification-settings.ts` と `client/lib/shared/schemas/notification-settings.ts`（valibot。server 側は `server-go/internal/settings` が同じ挙動を Go で持つ）。
- **永続化**: `server-go/internal/store` の singleton（collection `notification`、SQLite `mirakc-ui.sqlite3`）。旧 ntfy の `url` / `token` は読み捨て、未保存・不正値は既定値（通知無効）にフォールバック。
- **API**: `/api/notification-settings` — GET（保存値をそのまま返す）/ PUT（全上書き）/ POST `/test/discord`（保存前の webhookUrl で実送信、失敗 502）。`/test/ntfy` は廃止。
- **送信**: `server-go/internal/settings` の `SendDiscord`（Discord Incoming Webhook へ JSON embed を POST）。失敗は false（throw しない）。
- **イベント検知**は 2 系統:
  - SSE: `server-go/internal/mirakc` の `SubscribeEvents` が `/events` を購読（接続先は `EventsURL` で構築。切断時 5 秒再接続）。`RecordingEventOf` が `recording.started` / `recording.stopped` / `recording.failed`（data `{programId}`）を判別する
  - プロキシフック: mirakc に予約の登録/削除を表す SSE イベントは**無い**ため、`server-go/internal/mirakc` の `NewProxy` が `POST /recording/schedules` / `DELETE /recording/schedules/{id}` の成功をフックで検知する（UI からの手動操作をカバー。キーワードジョブは mirakc 直叩きなので二重通知しない）。フックは転送応答を遅らせないよう await しない
- **通知の組み立て**: `notifyProgramEvent(deps, { key, programId, program? })`。key は `scheduled | started | stopped | failed | unscheduled`。番組名・チャンネル名・放送時間入り。`program` を渡せば `GET /programs/{id}` をスキップ（プロキシの POST 応答を流用）。mirakc の HTTP エラーはログに残す。
- **配線**: `server-go/internal/app` の `notifyIfEnabled`。送信のたびに SQLite から設定を読み、対応トグル + `IsValidDiscordWebhookURL` を確認するため、保存後の反映に再起動は不要。`MIRAKC_URL` 未設定ならジョブ・購読とも起動しない。
- **client**: 設定ページ `/settings` の通知節（`organisms/Settings/NotificationSection.tsx` + `Notification/EventToggles.tsx`）。Webhook URL は下書き + 保存、トグルは即時保存、Discord テスト送信は下書き URL を使用。

## ルールのデータモデル

`client/lib/shared/keyword-rules.ts`（client 側）と `server-go/internal/api`（Go 側）の `KeywordRule`:

- `keyword` — 番組名（name のみ、description は対象外）の部分一致。大文字小文字無視
- `from` / `to` — ローカル日付 `YYYY-MM-DD`、両端含む。未指定は無制限
- `channels` — チャンネル（`MirakurunChannel.channel`、例 `"27"` / `"BS15_0"`）の配列。空 = 全チャンネル。チャンネル単位で指定し、配下の全サービスを横断して対象にする。旧 `serviceIds`（複合 service id）形式の保存値は読み戻し時に `channels: []`（全チャンネル）へフォールバックする（Go 移行の import 検証で不正レコードはスキップされる）
- `genres` — ARIB lv1 コード (0..15) の配列。空 = 全ジャンル（交差判定）
- `enabled` — 停止中は自動予約の対象外

client 側の一致判定 `matchesKeywordRule` はここに置く（フォームの一致プレビューで使用）。入力検証 (`parseKeywordRuleInput`) は server 側のみの契約で `server-go/internal/settings` が Go で持つ（同一の OpenAPI スキーマと移植済みテストでドリフトを検出する）。

## 構成

- **永続化**: `server-go/internal/store`（SQLite `${DATA_DIR:-./data}/mirakc-ui.sqlite3`、generic `records` テーブル・collection `keyword-rules`）。1 接続を全ドメインで共有する。テストはテンポラリディレクトリの DB で実行する。
- **CRUD API**: `server-go/internal/httpapi` が `/api/keyword-rules` にマウント。GET（一覧）/ POST（追加）/ PUT `/{id}`（全項目上書き、有効・停止トグルもこれ）/ DELETE `/{id}`。

## client

- `/settings` は表示・再生・通知・実況コメントをまとめた設定ページ（`client/routes/settings.tsx` / `templates/Settings.tsx`）。
- `/recordings/keywords` ルート（`client/routes/recordings/keywords.tsx`、レイアウト)。録画画面から遷移する。
- 登録/編集モーダルは URL と対応する子ルートが描画し、レイアウトの `<Outlet/>`（template の `children`）として一覧の上に重なる（番組表のモーダルと同じパターン）:
  - 新規: `/recordings/keywords/new`（`client/routes/recordings/keywords/new.tsx`）
  - 編集: `/recordings/keywords/$ruleId`（`client/routes/recordings/keywords/$ruleId.tsx`。読み込み後に対象が無ければ一覧へ戻す）
- ルールは素の fetch ラッパー（`client/lib/api/keyword-rules.ts`）+ TanStack Query。プレビュー用の番組は slim `/api/programs` の窓（`useUpcomingPrograms`）、サービス・チャンネルは `$api` で取得する。
- 「今後 7 日間」の対象番組の組み立ては `client/lib/keyword-preview.ts`（`buildUpcoming`）。
- コンポーネント:
  - `organisms/KeywordRules/RuleRow.tsx` — 有効/停止トグル・条件チップ（期間 / ChannelBadge / GenreTag）・一致件数・編集・削除確認
  - `organisms/KeywordRules/RuleFormModal.tsx` — 登録/編集モーダル。キーワード必須、期間（開始 > 終了はエラー）、チャンネル（放送波ごとにグループ表示）、ジャンル（ジャンル色チップ）、一致番組のライブプレビュー（先頭 5 件 + ほか N 件）。本文のみスクロールしフッターは固定（atoms/Modal は overflow を子に委ねる）
  - `templates/KeywordRules.tsx` — ツールバー（タイトル + 番組表へ + テーマ切替）、集計付きヘッダ（登録数・有効数・一致番組数）、カード一覧、空状態
