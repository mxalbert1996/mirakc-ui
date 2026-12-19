// This file was auto-generated from the OpenAPI definition in docs/api.
// Do not make direct changes to the file. Regenerate with:
//   npm --prefix ./docs/api run bundle:json
//   npm --prefix ./docs/api run emit-server-schemas -- ../client/lib/api/internal-schemas.ts
//   pnpm exec oxfmt client/lib/api/internal-schemas.ts
//
// docs/api の component schema (= JSON Schema) の生成物。Go サーバの型は
// oapi-codegen が同じ docs/api から生成し、クライアントのフォーム検証は
// client/lib/shared/schemas/* の valibot スキーマを使う。

export const internalSchemas = {
  AuthTicketResponse: {
    type: "object",
    additionalProperties: false,
    description:
      "ワンタイムチケットの発行応答。\n\nEventSource と mpegts.js はリクエストヘッダを設定できないため、ストリームの取得ではこのチケットを `ticket` クエリパラメータで渡す。チケットは発行から約 60 秒・最大 5 回の使用で失効する。\n",
    required: ["ticket"],
    properties: {
      ticket: {
        type: ["string", "null"],
        description:
          "発行したワンタイムチケット。AUTH_TOKEN が未設定 (認証無効) の場合は null になる。",
        example: "kZ8vF2q0T4mN6xY3wU9sB1aC",
      },
    },
  },
  KeywordRule: {
    type: "object",
    additionalProperties: false,
    description:
      "キーワード自動録画のルール。\n\n一致した未予約かつ将来の番組を定期ジョブが自動で予約する。\n",
    required: ["id", "keyword", "channels", "genres", "enabled", "createdAt"],
    properties: {
      id: {
        type: "string",
        format: "uuid",
        description: "ルールの識別子。",
      },
      keyword: {
        type: "string",
        description: "番組名に対して部分一致させるキーワード。大文字小文字は区別しない。",
        example: "大相撲",
      },
      from: {
        type: "string",
        format: "date-time",
        description:
          "期間の開始日時。RFC 3339 形式でタイムゾーンを含み、開始日の 00:00:00 を表す。未指定は無制限。",
        example: "2026-01-01T00:00:00+09:00",
      },
      to: {
        type: "string",
        format: "date-time",
        description:
          "期間の終了日時。RFC 3339 形式でタイムゾーンを含み、終了日の 23:59:59 を表す。未指定は無制限。",
        example: "2026-01-31T23:59:59+09:00",
      },
      channels: {
        type: "array",
        items: {
          type: "string",
        },
        description:
          "対象チャンネルの Mirakurun channel (MirakurunChannel.channel) の配列。空配列は全チャンネルを表す。チャンネル配下の全サービスを横断して対象にする。",
      },
      genres: {
        type: "array",
        items: {
          type: "integer",
          minimum: 0,
          maximum: 15,
        },
        description:
          "対象ジャンルの ARIB lv1 コード (0 から 15) の配列。空配列は全ジャンルを表す。",
      },
      enabled: {
        type: "boolean",
        description: "有効か停止か。停止中は自動予約の対象から外れる。",
      },
      createdAt: {
        type: "integer",
        format: "int64",
        description: "登録日時。epoch ミリ秒。",
      },
    },
  },
  KeywordRuleInput: {
    type: "object",
    additionalProperties: false,
    description:
      "キーワード自動録画ルールの登録および更新の入力。\n\nサーバが採番する `id` と `createdAt` を除いた項目で構成する。\n",
    required: ["keyword"],
    properties: {
      keyword: {
        type: "string",
        description: "番組名に対して部分一致させるキーワード。大文字小文字は区別しない。",
        example: "大相撲",
      },
      from: {
        type: "string",
        format: "date-time",
        description:
          "期間の開始日時。RFC 3339 形式でタイムゾーンを含み、開始日の 00:00:00 を表す。未指定は無制限。",
        example: "2026-01-01T00:00:00+09:00",
      },
      to: {
        type: "string",
        format: "date-time",
        description:
          "期間の終了日時。RFC 3339 形式でタイムゾーンを含み、終了日の 23:59:59 を表す。未指定は無制限。",
        example: "2026-01-31T23:59:59+09:00",
      },
      channels: {
        type: "array",
        items: {
          type: "string",
        },
        default: [],
        description:
          "対象チャンネルの Mirakurun channel (MirakurunChannel.channel) の配列。空配列または未指定は全チャンネルを表す。チャンネル配下の全サービスを横断して対象にする。",
      },
      genres: {
        type: "array",
        items: {
          type: "integer",
          minimum: 0,
          maximum: 15,
        },
        default: [],
        description:
          "対象ジャンルの ARIB lv1 コード (0 から 15) の配列。空配列または未指定は全ジャンルを表す。",
      },
      enabled: {
        type: "boolean",
        default: true,
        description: "有効か停止か。停止中は自動予約の対象から外れる。未指定は有効。",
      },
    },
  },
  LiveCommentMapping: {
    type: "object",
    additionalProperties: false,
    description:
      "実況コメントの割り当て 1 件。\n\nmirakc のチャンネル (MirakurunChannel.channel) に対し、取得元とその取得元での実況チャンネル ID を 1 組対応づける。チャンネル配下の全サービスでこの割り当てを使う。同じチャンネルに別の取得元を割り当てるときは、別のエントリとして登録する。\n",
    required: ["id", "channel", "source", "channelId", "enabled", "createdAt"],
    properties: {
      id: {
        type: "string",
        format: "uuid",
        description: "割り当ての識別子。",
      },
      channel: {
        type: "string",
        description: "対象チャンネルの Mirakurun channel (MirakurunChannel.channel)。",
        example: "27",
      },
      source: {
        type: "string",
        enum: ["nicolive", "nx-jikkyo"],
        description: "コメントの取得元。",
        example: "nx-jikkyo",
      },
      channelId: {
        type: "string",
        description: "取得元のチャンネル ID。nicolive は `ch` 始まり、nx-jikkyo は `jk` 始まり。",
        example: "jk1",
      },
      enabled: {
        type: "boolean",
        description: "有効か停止か。停止中はコメント解決の対象から外れる。",
      },
      createdAt: {
        type: "integer",
        format: "int64",
        description: "登録日時。epoch ミリ秒。",
      },
    },
  },
  LiveCommentMappingInput: {
    type: "object",
    additionalProperties: false,
    description:
      "実況コメント割り当ての登録および更新の入力。\n\nサーバが採番する `id` と `createdAt` を除いた項目で構成する。\n",
    required: ["channel", "source", "channelId"],
    properties: {
      channel: {
        type: "string",
        description:
          "対象チャンネルの Mirakurun channel (MirakurunChannel.channel)。前後の空白は取り除き、空にはできない。",
        example: "27",
      },
      source: {
        type: "string",
        enum: ["nicolive", "nx-jikkyo"],
        description: "コメントの取得元。",
        example: "nx-jikkyo",
      },
      channelId: {
        type: "string",
        description:
          "取得元のチャンネル ID。nicolive は `ch` 始まり、nx-jikkyo は `jk` 始まり。前後の空白は取り除き、取得元ごとの形式に合わない値は受け付けない。",
        example: "jk1",
      },
      enabled: {
        type: "boolean",
        default: true,
        description: "有効か停止か。停止中はコメント解決の対象から外れる。未指定は有効。",
      },
    },
  },
  NotificationSettings: {
    type: "object",
    additionalProperties: false,
    description:
      "Discord への録画イベント通知の設定。\n\n各イベントのトグルが 1 つでも有効な場合は、`discordWebhookUrl` が必須となる。\n",
    required: ["discordWebhookUrl", "onSchedule", "onStart", "onEnd", "onFail", "onRemove"],
    properties: {
      discordWebhookUrl: {
        type: "string",
        description:
          "通知先 Discord の Incoming Webhook URL。空文字は Discord への通知を無効にすることを表す。",
        example: "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz",
      },
      onSchedule: {
        type: "boolean",
        description: "録画予約の登録 (キーワード自動録画と手動) を通知するか。",
      },
      onStart: {
        type: "boolean",
        description: "録画開始を通知するか。",
      },
      onEnd: {
        type: "boolean",
        description: "録画終了を通知するか。",
      },
      onFail: {
        type: "boolean",
        description: "録画失敗を通知するか。",
      },
      onRemove: {
        type: "boolean",
        description: "録画予約の削除を通知するか。",
      },
    },
  },
  NotificationTestDiscordRequest: {
    type: "object",
    description:
      "Discord へのテスト通知の送信先。\n\n保存前の入力値 (webhookUrl) をそのまま受け取り、実際に Discord の Webhook へ送信する。\n",
    required: ["webhookUrl"],
    properties: {
      webhookUrl: {
        type: "string",
        description: "通知先 Discord の Incoming Webhook URL。",
        example: "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz",
      },
    },
  },
  NotificationTestResponse: {
    type: "object",
    required: ["ok"],
    properties: {
      ok: {
        type: "boolean",
        const: true,
        description: "テスト通知の送信に成功したことを表す。",
      },
    },
  },
  RequestPutNotificationSettings: {
    type: "object",
    additionalProperties: false,
    description:
      "Discord への録画イベント通知の設定の保存入力。\n\n全項目を入力で上書きする。イベントのトグルが 1 つでも有効な場合は `discordWebhookUrl` が必須となる。\n",
    properties: {
      discordWebhookUrl: {
        type: "string",
        default: "",
        description:
          "通知先 Discord の Incoming Webhook URL。空文字は Discord への通知を無効にすることを表す。前後の空白は取り除き、空でない場合は Discord の Webhook URL の形式に合わない値は受け付けない。",
        example: "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz",
      },
      onSchedule: {
        type: "boolean",
        default: false,
        description: "録画予約の登録 (キーワード自動録画と手動) を通知するか。未指定は無効。",
      },
      onStart: {
        type: "boolean",
        default: false,
        description: "録画開始を通知するか。未指定は無効。",
      },
      onEnd: {
        type: "boolean",
        default: false,
        description: "録画終了を通知するか。未指定は無効。",
      },
      onFail: {
        type: "boolean",
        default: false,
        description: "録画失敗を通知するか。未指定は無効。",
      },
      onRemove: {
        type: "boolean",
        default: false,
        description: "録画予約の削除を通知するか。未指定は無効。",
      },
    },
  },
  ResponseError: {
    type: "object",
    required: ["error"],
    properties: {
      error: {
        type: "string",
        description: "エラーの内容を表すメッセージ。",
        example: "keyword: must be a non-empty string",
      },
    },
  },
} as const;
