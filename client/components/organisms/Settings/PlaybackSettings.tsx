import { useState } from "react";
import { canPlayHevc, isHevcPreferred, setHevcPreferred } from "../../../lib/hevc-preference.ts";
import { t } from "../../../locales/i18n.ts";
import SectionTitle from "../../atoms/SectionTitle.tsx";
import ToggleSwitch from "../../atoms/ToggleSwitch.tsx";
import List from "../../molecules/List.tsx";
import ListRow from "../../molecules/ListRow.tsx";
import styles from "./PlaybackSettings.module.css";

/**
 * 再生設定のセクション。HEVC を再生できるかはブラウザ次第なので、設定は
 * ブラウザ内 (localStorage) に保存し、非対応ブラウザではトグルを無効にする。
 */
export default function PlaybackSettings() {
  const [supported] = useState(canPlayHevc);
  const [preferred, setPreferred] = useState(isHevcPreferred);
  const enabled = supported && preferred;
  const label = t("settings.playback.hevc.label");

  const toggle = () => {
    const next = !preferred;
    setPreferred(next);
    setHevcPreferred(next);
  };

  return (
    <section className={styles.section}>
      <SectionTitle>{t("settings.playback.title")}</SectionTitle>
      <List>
        <ListRow
          title={label}
          caption={
            supported
              ? t("settings.playback.hevc.description")
              : t("settings.playback.hevc.unsupported")
          }
          trailing={
            <ToggleSwitch checked={enabled} disabled={!supported} label={label} onToggle={toggle} />
          }
        />
      </List>
    </section>
  );
}
