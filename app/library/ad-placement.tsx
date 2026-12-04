import styles from "../ui/surfaces.module.css";

export function AdPlacement({ language, migrated = false }: { language: "vi" | "en"; migrated?: boolean }) {
  if (process.env.AD_PREVIEW_ENABLED !== "true") return null;

  return (
    <aside className={migrated ? `adPlacement ${styles.adPreview}` : "adPlacement"} aria-label={language === "vi" ? "Vị trí quảng cáo thử nghiệm" : "Advertising preview"}>
      <span>{language === "vi" ? "Vị trí quảng cáo thử nghiệm" : "Advertising preview"}</span>
    </aside>
  );
}
