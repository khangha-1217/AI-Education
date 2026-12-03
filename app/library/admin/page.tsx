import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin, type Publication } from "../../../lib/publications";
import { database } from "../../../lib/supabase";
import { savePublication, unpublishPublication } from "./actions";

export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; lang?: string; status?: string }>;
}) {
  if (!(await isAdmin())) redirect("/library");
  const { id, lang, status } = await searchParams;
  const en = lang === "en";
  const db = await database();
  const { data, error } = await db
    .from("publications")
    .select("id,kind,language,title,body,file_name,file_path,published")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  const items = (data ?? []) as Publication[];
  const editing = items.find((item) => item.id === id);
  return (
    <main className="account workspace" lang={en ? "en" : "vi"}>
      <div className="accountBar">
        <Link href="/library">{en ? "Library" : "Kho học liệu"}</Link>
        <Link href={"/library/admin?lang=" + (en ? "vi" : "en")}>
          {en ? "Tiếng Việt" : "English"}
        </Link>
      </div>
      <h1>{en ? "Manage public content" : "Quản lý nội dung công khai"}</h1>
      {status && (
        <p role="status">
          {status === "saved"
            ? en
              ? "Saved."
              : "Đã lưu."
            : status === "unpublished"
              ? en
                ? "Unpublished."
                : "Đã gỡ xuất bản."
              : en
                ? "Could not save. Check the fields and try again."
                : "Chưa lưu được. Kiểm tra nội dung và thử lại."}
        </p>
      )}
      <div className="workspaceGrid">
        <form className="panel" action={savePublication}>
          <h2>
            {editing
              ? en
                ? "Edit content"
                : "Sửa nội dung"
              : en
                ? "New content"
                : "Nội dung mới"}
          </h2>
          <input type="hidden" name="id" value={editing?.id ?? ""} />
          <label>
            {en ? "Title" : "Tiêu đề"}
            <input
              name="title"
              maxLength={160}
              required
              defaultValue={editing?.title}
            />
          </label>
          <label>
            {en ? "Type" : "Loại"}
            <select name="kind" defaultValue={editing?.kind ?? "resource"}>
              <option value="resource">{en ? "Resource" : "Học liệu"}</option>
              <option value="guide">{en ? "Guide" : "Hướng dẫn"}</option>
            </select>
          </label>
          <label>
            {en ? "Content language" : "Ngôn ngữ nội dung"}
            <select name="language" defaultValue={editing?.language ?? "vi"}>
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>
            {en ? "Content" : "Nội dung"}
            <textarea name="body" rows={9} defaultValue={editing?.body} />
          </label>
          <label>
            {en ? "Resource file (up to 10 MB)" : "Tệp học liệu (tối đa 10 MB)"}
            <input type="file" name="file" />
          </label>
          {editing?.file_name && <p>{editing.file_name}</p>}
          <label className="checkbox">
            <input
              type="checkbox"
              name="published"
              defaultChecked={editing?.published}
            />
            {en ? "Publish now" : "Xuất bản ngay"}
          </label>
          <button>{en ? "Save" : "Lưu"}</button>
        </form>
        <section className="panel">
          <h2>{en ? "Content" : "Nội dung"}</h2>
          {items.map((item) => (
            <article className="adminItem" key={item.id}>
              <Link
                href={
                  "/library/admin?id=" + item.id + "&lang=" + (en ? "en" : "vi")
                }
              >
                {item.title}
              </Link>
              <p>
                {item.published
                  ? en
                    ? "Published"
                    : "Đã xuất bản"
                  : en
                    ? "Draft"
                    : "Bản nháp"}
              </p>
              {item.published && (
                <form action={unpublishPublication}>
                  <input type="hidden" name="id" value={item.id} />
                  <button className="secondary">
                    {en ? "Unpublish" : "Gỡ xuất bản"}
                  </button>
                </form>
              )}
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
