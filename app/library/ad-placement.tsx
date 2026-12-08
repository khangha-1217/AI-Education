import { message } from "../../lib/i18n";
import styles from "../ui/surfaces.module.css";

export function AdPlacement({ language }: { language: "vi" | "en" }) {
  if (process.env.AD_PREVIEW_ENABLED !== "true") return null;

  return (
    <aside className={styles.adPreview} aria-label={message(language, "library.ad-placement.advertising_preview")}>
      <span>{message(language, "library.ad-placement.advertising_preview")}</span>
    </aside>
  );
}
