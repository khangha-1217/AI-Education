import { message } from "../../../lib/i18n";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin, type Publication } from "../../../lib/publications";
import { database } from "../../../lib/supabase";
import actions from "../../ui/actions.module.css";
import controls from "../../ui/form-controls.module.css";
import notices from "../../ui/notices.module.css";
import surfaces from "../../ui/surfaces.module.css";
import { savePublication, unpublishPublication } from "./actions";
import { EditorHeading } from "./editor-heading";
import styles from "./admin.module.css";

export default async function Admin({ searchParams }: {
  searchParams: Promise<{ id?: string; lang?: string; status?: string }>;
}) {
  if (!(await isAdmin())) redirect("/library");
  const { id, lang, status } = await searchParams;
  const en = lang === "en";
  const language = en ? "en" : "vi";
  const db = await database();
  const { data, error } = await db.from("publications")
    .select("id,kind,language,title,body,file_name,file_path,published")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  const items = (data ?? []) as Publication[];
  const editing = items.find((item) => item.id === id);
  const successful = status === "saved" || status === "unpublished";

  return (
    <main className={styles.main} lang={language}>
      <div className={styles.content}>
        <div className={styles.bar}>
          <Link className={actions.text} href="/library">{message(en ? "en" : "vi", "library.admin.page.library")}</Link>
          <Link className={actions.text} href={`/library/admin?lang=${en ? "vi" : "en"}`}>
            {message(en ? "en" : "vi", "library.admin.page.switch_language")}
          </Link>
        </div>
        <h1 className={styles.title}>{message(en ? "en" : "vi", "library.admin.page.manage_public_content")}</h1>
        {status && <p className={`${notices.notice} ${successful ? notices.success : notices.error} ${styles.notice}`}
          role={successful ? "status" : "alert"}>
          {status === "saved" ? (message(en ? "en" : "vi", "library.admin.page.saved"))
            : status === "unpublished" ? (message(en ? "en" : "vi", "library.admin.page.unpublished"))
              : message(en ? "en" : "vi", "library.admin.page.could_not_save_check_the_fields_and_try_again")}
        </p>}
        {id && !editing && <p className={`${notices.notice} ${notices.error} ${styles.notice}`} role="alert">
          {message(en ? "en" : "vi", "library.admin.page.content_not_found")}
        </p>}
        <div className={styles.layout}>
          <section className={`${surfaces.panel} ${styles.list}`} aria-labelledby="publication-list-heading">
            <div className={styles.listHead}>
              <h2 id="publication-list-heading" className={styles.sectionTitle} tabIndex={-1}>
                {message(en ? "en" : "vi", "library.admin.page.content")}
              </h2>
              <a className={`${actions.text} ${styles.narrowLink}`} href="#editor-heading">
                {message(en ? "en" : "vi", "library.admin.page.go_to_form")}
              </a>
              {editing && <Link className={actions.text} href={`/library/admin?lang=${language}#editor-heading`}>
                {message(en ? "en" : "vi", "library.admin.page.new_content")}
              </Link>}
            </div>
            {items.length === 0 && <p className={styles.empty}>{message(en ? "en" : "vi", "library.admin.page.no_content_yet")}</p>}
            {items.map((item) => (
              <article className={`${surfaces.row} ${styles.row} ${editing?.id === item.id ? styles.selected : ""}`} key={item.id}>
                {editing?.id === item.id && <span className={styles.selectedText}>{message(en ? "en" : "vi", "library.admin.page.editing")}</span>}
                <p className={styles.itemTitle}>{item.title}</p>
                <p className={styles.meta}>{item.published ? (message(en ? "en" : "vi", "library.admin.page.published")) : (message(en ? "en" : "vi", "library.admin.page.draft"))}</p>
                <div className={styles.rowActions}>
                  <Link className={actions.text} href={`/library/admin?id=${item.id}&lang=${language}#editor-heading`}>
                    {message(en ? "en" : "vi", "library.admin.page.edit")}
                  </Link>
                  {item.published && <form action={unpublishPublication}>
                    <input type="hidden" name="id" value={item.id} />
                    <button className={actions.secondary}>{message(en ? "en" : "vi", "library.admin.page.unpublish")}</button>
                  </form>}
                </div>
              </article>
            ))}
          </section>
          <form className={`${surfaces.panel} ${styles.form}`} action={savePublication} aria-labelledby="editor-heading">
            <EditorHeading editingId={editing?.id}>
              {editing ? (message(en ? "en" : "vi", "library.admin.page.edit_content")) : (message(en ? "en" : "vi", "library.admin.page.new_content"))}
            </EditorHeading>
            <a className={`${actions.text} ${styles.narrowLink}`} href="#publication-list-heading">
              {message(en ? "en" : "vi", "library.admin.page.back_to_list")}
            </a>
            <input type="hidden" name="id" value={editing?.id ?? ""} />
            <label className={styles.field}>{message(en ? "en" : "vi", "library.admin.page.title")}
              <input className={controls.control} name="title" maxLength={160} required defaultValue={editing?.title} />
            </label>
            <label className={styles.field}>{message(en ? "en" : "vi", "library.admin.page.type")}
              <select className={controls.control} name="kind" defaultValue={editing?.kind ?? "resource"}>
                <option value="resource">{message(en ? "en" : "vi", "library.admin.page.resource")}</option>
                <option value="guide">{message(en ? "en" : "vi", "library.admin.page.guide")}</option>
              </select>
            </label>
            <label className={styles.field}>{message(en ? "en" : "vi", "library.admin.page.content_language")}
              <select className={controls.control} name="language" defaultValue={editing?.language ?? "vi"}>
                <option value="vi">{message(en ? "en" : "vi", "common.language_vietnamese")}</option><option value="en">{message(en ? "en" : "vi", "common.language_english")}</option>
              </select>
            </label>
            <label className={styles.field}>{message(en ? "en" : "vi", "library.admin.page.content")}
              <textarea className={controls.control} name="body" rows={9} defaultValue={editing?.body} />
            </label>
            {editing?.file_name && <p className={styles.filename}>{message(en ? "en" : "vi", "library.admin.page.current_file")}{editing.file_name}</p>}
            <label className={styles.field}>{message(en ? "en" : "vi", "library.admin.page.resource_file_up_to_10_mb")}
              <input className={controls.control} type="file" name="file" />
            </label>
            <label className={controls.checkbox}>
              <input type="checkbox" name="published" defaultChecked={editing?.published} />
              {message(en ? "en" : "vi", "library.admin.page.publish_now")}
            </label>
            <button className={actions.primary}>{message(en ? "en" : "vi", "library.admin.page.save")}</button>
          </form>
        </div>
      </div>
    </main>
  );
}
