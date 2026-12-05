import Link from "next/link";
import { database } from "../../lib/supabase";
import type { Publication } from "../../lib/publications";
import { AdPlacement } from "./ad-placement";
import actions from "../ui/actions.module.css";
import surfaces from "../ui/surfaces.module.css";
import styles from "./library.module.css";

export default async function Library({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const { lang } = await searchParams;
  const en = lang === "en";
  const db = await database();
  const { data, error } = await db
    .from("publications")
    .select("id,kind,language,title,body,file_name,file_path,published")
    .eq("published", true)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  const items = (data ?? []) as Publication[];
  return (
    <main className={styles.main} lang={en ? "en" : "vi"}>
      <div className={styles.content}>
        <div className={styles.bar}>
          <Link className={styles.brand} href="/">
            <span className={styles.brandIcon} aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19" />
              </svg>
            </span>
            Giáo dục AI
          </Link>
          <Link className={actions.text} href={"/library?lang=" + (en ? "vi" : "en")}>
            {en ? "Tiếng Việt" : "English"}
          </Link>
        </div>
        <h1 className={styles.title}>{en ? "Resources and guides" : "Học liệu và hướng dẫn"}</h1>
        <AdPlacement language={en ? "en" : "vi"} migrated />
        <div className={styles.cards}>
          {items.map((item) => (
            <article className={`${surfaces.card} ${styles.card}`} key={item.id}>
              <span className={surfaces.learningLabel}>
                {item.kind === "guide"
                  ? en
                    ? "Guide"
                    : "Hướng dẫn"
                  : en
                    ? "Resource"
                    : "Học liệu"}{" "}
                · {item.language.toUpperCase()}
              </span>
              <h2 className={styles.cardTitle}>
                <Link
                  className={styles.cardLink}
                  href={"/library/" + item.id + "?lang=" + (en ? "en" : "vi")}
                >
                  {item.title}
                </Link>
              </h2>
              <p className={styles.summary}>{item.body.slice(0, 180)}</p>
            </article>
          ))}
          {items.length === 0 && (
            <p className={styles.empty}>
              {en ? "No published content yet." : "Chưa có nội dung được xuất bản."}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
