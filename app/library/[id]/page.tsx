import { message } from "../../../lib/i18n";
import { notFound } from "next/navigation";
import Link from "next/link";
import { database } from "../../../lib/supabase";
import type { Publication } from "../../../lib/publications";
import { AdPlacement } from "../ad-placement";
import actions from "../../ui/actions.module.css";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./detail.module.css";

export default async function PublicationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const [{ id }, { lang }] = await Promise.all([params, searchParams]);
  const en = lang === "en";
  const db = await database();
  const { data } = await db
    .from("publications")
    .select("id,kind,language,title,body,file_name,file_path,published")
    .eq("id", id)
    .eq("published", true)
    .maybeSingle();
  if (!data) notFound();
  const item = data as Publication;
  return (
    <main className={styles.main} lang={en ? "en" : "vi"}>
      <div className={styles.content}>
        <Link className={actions.text} href={"/library?lang=" + (en ? "en" : "vi")}>
          {message(en ? "en" : "vi", "library.detail.page.resources_and_guides")}
        </Link>
        <article className={`${surfaces.panel} ${styles.article}`}>
          <span className={surfaces.learningLabel}>
            {item.kind === "guide"
              ? message(en ? "en" : "vi", "library.detail.page.guide")
              : message(en ? "en" : "vi", "library.detail.page.resource")}{" "}
            · {item.language.toUpperCase()}
          </span>
          <h1 className={styles.title}>{item.title}</h1>
          <p className={styles.body}>{item.body}</p>
          {item.file_path && (
            <a className={actions.primary} href={"/library/" + id + "/download"}>
              {message(en ? "en" : "vi", "library.detail.page.download")}
            </a>
          )}
        </article>
        <AdPlacement language={en ? "en" : "vi"} />
      </div>
    </main>
  );
}
