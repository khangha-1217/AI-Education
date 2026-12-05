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
          <Link className={actions.text} href="/library">{en ? "Library" : "Kho học liệu"}</Link>
          <Link className={actions.text} href={`/library/admin?lang=${en ? "vi" : "en"}`}>
            {en ? "Tiếng Việt" : "English"}
          </Link>
        </div>
        <h1 className={styles.title}>{en ? "Manage public content" : "Quản lý nội dung công khai"}</h1>
        {status && <p className={`${notices.notice} ${successful ? notices.success : notices.error} ${styles.notice}`}
          role={successful ? "status" : "alert"}>
          {status === "saved" ? (en ? "Saved." : "Đã lưu.")
            : status === "unpublished" ? (en ? "Unpublished." : "Đã gỡ xuất bản.")
              : en ? "Could not save. Check the fields and try again." : "Chưa lưu được. Kiểm tra nội dung và thử lại."}
        </p>}
        {id && !editing && <p className={`${notices.notice} ${notices.error} ${styles.notice}`} role="alert">
          {en ? "Content not found." : "Không tìm thấy nội dung."}
        </p>}
        <div className={styles.layout}>
          <section className={`${surfaces.panel} ${styles.list}`} aria-labelledby="publication-list-heading">
            <div className={styles.listHead}>
              <h2 id="publication-list-heading" className={styles.sectionTitle} tabIndex={-1}>
                {en ? "Content" : "Nội dung"}
              </h2>
              <a className={`${actions.text} ${styles.narrowLink}`} href="#editor-heading">
                {en ? "Go to form" : "Đến biểu mẫu"}
              </a>
              {editing && <Link className={actions.text} href={`/library/admin?lang=${language}#editor-heading`}>
                {en ? "New content" : "Nội dung mới"}
              </Link>}
            </div>
            {items.length === 0 && <p className={styles.empty}>{en ? "No content yet." : "Chưa có nội dung nào."}</p>}
            {items.map((item) => (
              <article className={`${surfaces.row} ${styles.row} ${editing?.id === item.id ? styles.selected : ""}`} key={item.id}>
                {editing?.id === item.id && <span className={styles.selectedText}>{en ? "Editing" : "Đang sửa"}</span>}
                <p className={styles.itemTitle}>{item.title}</p>
                <p className={styles.meta}>{item.published ? (en ? "Published" : "Đã xuất bản") : (en ? "Draft" : "Bản nháp")}</p>
                <div className={styles.rowActions}>
                  <Link className={actions.text} href={`/library/admin?id=${item.id}&lang=${language}#editor-heading`}>
                    {en ? "Edit" : "Sửa"}
                  </Link>
                  {item.published && <form action={unpublishPublication}>
                    <input type="hidden" name="id" value={item.id} />
                    <button className={actions.secondary}>{en ? "Unpublish" : "Gỡ xuất bản"}</button>
                  </form>}
                </div>
              </article>
            ))}
          </section>
          <form className={`${surfaces.panel} ${styles.form}`} action={savePublication} aria-labelledby="editor-heading">
            <EditorHeading editingId={editing?.id}>
              {editing ? (en ? "Edit content" : "Sửa nội dung") : (en ? "New content" : "Nội dung mới")}
            </EditorHeading>
            <a className={`${actions.text} ${styles.narrowLink}`} href="#publication-list-heading">
              {en ? "Back to list" : "Về danh sách"}
            </a>
            <input type="hidden" name="id" value={editing?.id ?? ""} />
            <label className={styles.field}>{en ? "Title" : "Tiêu đề"}
              <input className={controls.control} name="title" maxLength={160} required defaultValue={editing?.title} />
            </label>
            <label className={styles.field}>{en ? "Type" : "Loại"}
              <select className={controls.control} name="kind" defaultValue={editing?.kind ?? "resource"}>
                <option value="resource">{en ? "Resource" : "Học liệu"}</option>
                <option value="guide">{en ? "Guide" : "Hướng dẫn"}</option>
              </select>
            </label>
            <label className={styles.field}>{en ? "Content language" : "Ngôn ngữ nội dung"}
              <select className={controls.control} name="language" defaultValue={editing?.language ?? "vi"}>
                <option value="vi">Tiếng Việt</option><option value="en">English</option>
              </select>
            </label>
            <label className={styles.field}>{en ? "Content" : "Nội dung"}
              <textarea className={controls.control} name="body" rows={9} defaultValue={editing?.body} />
            </label>
            {editing?.file_name && <p className={styles.filename}>{en ? "Current file: " : "Tệp hiện có: "}{editing.file_name}</p>}
            <label className={styles.field}>{en ? "Resource file (up to 10 MB)" : "Tệp học liệu (tối đa 10 MB)"}
              <input className={controls.control} type="file" name="file" />
            </label>
            <label className={controls.checkbox}>
              <input type="checkbox" name="published" defaultChecked={editing?.published} />
              {en ? "Publish now" : "Xuất bản ngay"}
            </label>
            <button className={actions.primary}>{en ? "Save" : "Lưu"}</button>
          </form>
        </div>
      </div>
    </main>
  );
}
