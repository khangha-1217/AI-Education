import styles from "../ui/surfaces.module.css";

export function AdPlacement({ language }: { language: "vi" | "en" }) {
  if (process.env.AD_PREVIEW_ENABLED !== "true") return null;

  return (
    <aside className={styles.adPreview} aria-label={language === "vi" ? "Vị trí quảng cáo thử nghiệm" : "Advertising preview"}>
      <span>{language === "vi" ? "Vị trí quảng cáo thử nghiệm" : "Advertising preview"}</span>
    </aside>
  );
}
