# 実況コメント

視聴画面の右パネル「実況コメント」タブに、視聴中チャンネルの実況コメントを時系列リスト表示する ([#38](https://github.com/ansanloms/mirakc-ui/issues/38))。コメント取得元 (ニコ生 / NX-Jikkyo) はプラッガブルで、複数を同時購読してまとめて表示する。取得元の有効/無効は設定画面で行い、視聴側にフィルタは持たない。

**弾幕表示 (動画上に流す表示) は実装しない**。ドワンゴのコメント表示特許 (衝突回避表示。特許第4695583号・第4734471号 = 2026/12/11 満了、第6526304号 = 2027/3/2 満了) が存続する間はリスト表示のみ。満了後に解禁を検討する。コメント投稿も現状スコープ外 (低優先)。

## アーキテクチャ

```
comments.Source (server-go/internal/comments)   ← 複数を束ねる
  → SSE 中継 (NewHandler, GET /api/comments/services/{id}/stream)
  → client/hooks/use-live-comments.ts (EventSource)
  → organisms/Watch/LiveCommentTab・Player のオーバーレイ (表示)
```

- **正規化型と source インターフェイス**: client 側は `client/lib/shared/comments/types.ts`、server 側は `server-go/internal/comments` (types.go)。`SourceComment { id, source, at, text, author? }` を SSE で client へ流す。ソースは `Source.Subscribe(ctx, target)` を実装する — 対応しないチャンネルなら **nil チャンネルを返す**。エラー時の再接続はソース側の責務。
- **SSE イベント**: `sources` (購読できた取得元 ID 配列。接続直後に 1 回。**空配列 = 実況非対応**で client は EventSource を閉じる) / `comment` (SourceComment の JSON) / `ping` (keep-alive 30 秒)。
- **SSE 接続ごとに全取得元を購読する**。同一サービス複数視聴での上流共有 (多重化) は将来課題。
- ソースの追加は `server-go/internal/comments` に実装を足して `internal/app` の `NewHandler(Deps{Sources: ...})` に並べる。予定: Bluesky・チャンネル毎の固定ハッシュタグ。

## 取得元 (comments.Source)

### ニコ生 (NDGR) — `server-go/internal/comments/nicolive.go`

本家ニコニコ実況 (ニコ生公式チャンネル) から**未ログイン**で受信する。

1. `https://live.nicovideo.jp/watch/{ch}` の `#embedded-data` (data-props JSON) から視聴セッション WS URL と放送状態を取得 (ch ID を watch URL に渡すと放送中番組へ解決される)
2. 視聴セッション WS で `startWatching` → `messageServer` から **NDGR View API の URI** を取得し即切断
3. `GET {viewUri}?at=now` の HTTP chunked + **length-delimited Protobuf** ストリームを読み、segment エントリの Segment API を並行受信 → chat をコメントとして流す。`next` カーソルで View へ再接続し続ける

- View API は CORS 制限でブラウザ直結不可 → サーバ中継が必須 (この構成の理由)。
- Protobuf は codegen せず、`ndgr/protobuf.go` (ワイヤーリーダ) + `ndgr/ndgr.go` (必要フィールドだけ手動デコード) で読む。フィールド番号の出典は n-air-app/nicolive-comment-protobuf (MIT)。
- 障害時は 10 秒待ちで再接続、放送休止中 (ON_AIR 以外) は 60 秒間隔で再確認、無通信 90 秒で張り替え。

### NX-Jikkyo — `server-go/internal/comments/nxjikkyo.go`

NX-Jikkyo (ニコニコ実況の後継互換サービス) から受信する。本家ニコ生に公式チャンネルが無い局 (BS 民放等) もカバーできるのが存在意義。

- `wss://nx-jikkyo.tsukumijima.net/api/v1/channels/{jk}/ws/comment` に**直結**し、open 時に旧ニコ生コメントサーバ形式の `thread` コマンド (`version:"20061206"`, `thread:""` で現在スレッド自動接続, `res_from` 負値で直近 N 件 + 以降リアルタイム) を送るだけ。視聴セッション・threadkey 不要、未ログイン可、keep-alive 不要 (本家 NDGR より単純)。
- `chat` メッセージを正規化: `at = date*1000 + floor(date_usec/1000)`、`id = "{thread}:{no}"`。no または thread が無いコメントは同じ id が重ならないよう中身由来の `x:{thread}:{date}.{date_usec}:{user_id}:{content}` を使う（再送は同じ id で重複排除）。匿名ハッシュ user_id は表示名にならないため author は出さない。
- 障害時は 10 秒待ちで再接続。

## チャンネル解決と設定 (`/settings`)

- 設定画面で取得元ごとに「mirakc サービス → 実況チャンネル ID」を割り当てる。ID 形式は取得元別 (ニコ生=`ch2646436` / NX-Jikkyo=`jk1`)。**各行に有効/無効スイッチ** (無効行は薄く表示・保存はされるが、コメント解決の対象外。入力の形式検証は有効/無効に関わらず行う)。
- 保存先は SQLite `mirakc-ui.sqlite3` の collection `live-comment`（`server-go/internal/store`、generic collection。未保存は空一覧）。API は `server-go/internal/httpapi` の GET/POST/PUT/DELETE `/api/live-comment-settings`。
- 型は 1 件 = `(channel, source, channelId)` の flat mapping（`{id, channel, source, channelId, enabled, createdAt}`、入力は `enabled` 省略可）。同じチャンネルに別取得元を割り当てるときは別エントリ。source は `nicolive` / `nx-jikkyo`。client の共有スキーマは `client/lib/shared/live-comment-settings.ts` / `client/lib/shared/schemas/live-comment-settings.ts`（valibot）、docs/api は `docs/api/components/schemas/LiveCommentMapping*.yaml`。旧 nested `assignments` 形式は移行せず、読み戻し時は不正レコードとして一覧から除外する（SQLite に残っても非表示）。
- 各ソースは `resolveChannelID` を注入され、**購読のたびに SQLite を読む** (保存後の反映に再起動不要)。組み込み対照表フォールバックは廃止済み — 割り当てが無ければ実況非対応 (sources イベントが空配列になり client が切断する)。無効行 (enabled:false) は解決しない。同じチャンネル・取得元で複数ある場合は一覧順 (作成日時の新しい順) で最初の有効なものを使う。
- 検証は client 側 (valibot スキーマ + `MappingFormModal`) と server 側 (`server-go/internal/settings` の `ParseLiveCommentMappingInput`) が同じ規則を持つ: channel/channelId は trim、channel は空不可、取得元ごとの channelId 形式 (`ch1...` / `jk1...`) を検証する。

## 視聴側の取得元表示

- SSE の `sources` イベント = サーバが購読できた取得元。`use-live-comments` が受信したコメントを**フィルタせず全件**蓄積する。**視聴側に取得元の ON/OFF フィルタは持たない** — 取得元の有効/無効は設定画面 (`/settings` の実況コメント節の有効スイッチ) が唯一のソース。視聴側に二重で持たない設計。
- 取得元が**複数あるとき各コメントに取得元バッジ** (色・タグは `client/lib/comment-source.ts`、色は code・ラベル/タグは locales `liveComment.source.*`)。`sources.length > 1` で出し分ける。
- バッジは実況タブ (`LiveCommentTab` → `CommentFeed`) とプレイヤーの映像上オーバーレイ (`Player` → `CommentFeed onVideo`) の両方に出る。

## ライセンス・参照の制約

- 参考実装は MIT の tsukumijima/NDGRClient・NX-Jikkyo・KonomiTV に限定する。**GPL-3.0 の n-air-app/n-air-app とライセンス無しの mujurin1/NDGRClient-ts からのコード流用は禁止** (前者は GPL 伝播、後者は all rights reserved)。
- 同梱物 (jikkyo-channels.json、移植ロジック、スキーマ参照、プロトコル参考) の帰属表示は `THIRD_PARTY_NOTICES.md` に集約してある。同種の vendoring を増やしたらここに追記する。
