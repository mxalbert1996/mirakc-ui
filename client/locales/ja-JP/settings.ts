export default {
  title: "設定",
  notificationLoading: "通知を読み込み中",
  liveCommentLoading: "実況コメントを読み込み中",
  notificationLoadFailed: "通知設定を取得できません",
  liveCommentLoadFailed: "実況コメントの設定を取得できません",
  notificationLoadFailedDescription:
    "保存済みの値を読めなかったので、入力欄は出していません。既定値で上書きしないためです。",
  liveCommentLoadFailedDescription: "保存済みの対応を読めなかったので、一覧は出していません。",
  display: {
    title: "表示",
    theme: "テーマ",
    themeOptions: {
      auto: "自動",
      light: "ライト",
      dark: "ダーク",
    },
  },
  playback: {
    title: "再生",
    hevc: {
      label: "HEVC (H.265) トランスコード",
      description:
        "対応ブラウザでは H.265 で配信します。オフのときは H.264 で配信します。設定はこのブラウザにのみ保存され、次にチャンネルを選んだときから反映されます。",
      unsupported: "このブラウザは HEVC の再生に対応していません。",
    },
  },
};
