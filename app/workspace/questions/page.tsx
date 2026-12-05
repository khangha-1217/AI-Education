import Link from "next/link";
import { redirect } from "next/navigation";
import { database } from "../../../lib/supabase";
import type { Question } from "../../../lib/questions";
import { deleteQuestion } from "./actions";
import { QuestionForm } from "./question-form";
import actions from "../../ui/actions.module.css";
import notices from "../../ui/notices.module.css";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./questions.module.css";

export default async function QuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; lang?: string; status?: string }>;
}) {
  const params = await searchParams;
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${params.lang === "en" ? "en" : "vi"}`);
  const { data: profile, error: profileError } = await db.from("workspaces")
    .select("language").eq("owner_id", user.id).maybeSingle();
  if (profileError) throw profileError;
  if (!profile) redirect("/workspace");

  const en = (params.lang ?? profile.language) === "en";
  const lang = en ? "en" : "vi";
  const { data, error } = await db.from("question_bank")
    .select("id,topic,kind,difficulty,prompt,options,answer_index,grading_guide")
    .eq("owner_id", user.id).order("updated_at", { ascending: false });
  if (error) throw error;
  const items = (data ?? []) as Question[];
  const editing = items.find((item) => item.id === params.id) ?? null;
  const status = params.status === "saved" ? (en ? "Question saved." : "Đã lưu câu hỏi.")
    : params.status === "deleted" ? (en ? "Question deleted." : "Đã xóa câu hỏi.")
    : null;

  return (
    <main className={styles.main} lang={lang}>
      <div className={styles.content}>
        <div className={styles.bar}>
          <Link className={actions.text} href={`/workspace?lang=${lang}`}>{en ? "Workspace" : "Không gian làm việc"}</Link>
          <Link className={actions.text} href={`/workspace/questions?lang=${en ? "vi" : "en"}${editing ? `&id=${editing.id}` : ""}`}>
            {en ? "Tiếng Việt" : "English"}
          </Link>
        </div>
        <h1 className={styles.title}>{en ? "Question bank" : "Ngân hàng câu hỏi"}</h1>
        {status && <p className={`${notices.notice} ${notices.success} ${styles.pageNotice}`} role="status">{status}</p>}
        {params.id && !editing && <p className={`${notices.notice} ${notices.error} ${styles.pageNotice}`} role="alert">{en ? "Question not found." : "Không tìm thấy câu hỏi."}</p>}
        {(params.status === "error" || params.status === "missing") && (
          <p className={`${notices.notice} ${notices.error} ${styles.pageNotice}`} role="alert">{en ? "Could not delete this question." : "Không thể xóa câu hỏi này."}</p>
        )}
        <div className={styles.layout}>
          <section className={`${surfaces.panel} ${styles.list}`} aria-labelledby="question-list-heading">
            <div className={styles.listHead}>
              <h2 className={styles.sectionTitle} id="question-list-heading" tabIndex={-1}>{en ? "Saved questions" : "Câu hỏi đã lưu"}</h2>
              <a className={`${actions.text} ${styles.narrowLink}`} href="#editor-heading">{en ? "Go to form" : "Đến biểu mẫu"}</a>
              {editing && <Link className={actions.text} href={`/workspace/questions?lang=${lang}#editor-heading`}>
                {en ? "New question" : "Câu hỏi mới"}
              </Link>}
            </div>
            {items.length === 0 && <p className={styles.empty}>{en ? "No questions yet." : "Chưa có câu hỏi nào."}</p>}
            {items.map((item) => (
              <article className={`${surfaces.row} ${styles.row} ${editing?.id === item.id ? styles.selected : ""}`} key={item.id}>
                {editing?.id === item.id && <span className={styles.selectedText}>{en ? "Editing" : "Đang sửa"}</span>}
                <p className={styles.prompt}>{item.prompt}</p>
                <p className={styles.meta}>{item.topic} · {item.kind === "essay" ? (en ? "Essay" : "Tự luận") : (en ? "Multiple choice" : "Trắc nghiệm")}</p>
                <div className={styles.rowActions}>
                  <Link className={actions.text} href={`/workspace/questions?id=${item.id}&lang=${lang}#editor-heading`}>{en ? "Edit" : "Sửa"}</Link>
                  <form action={deleteQuestion}>
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="lang" value={lang} />
                    <button className={actions.secondary}>{en ? "Delete" : "Xóa"}</button>
                  </form>
                </div>
              </article>
            ))}
          </section>
          <QuestionForm key={editing?.id ?? "new"} editing={editing} en={en} />
        </div>
      </div>
    </main>
  );
}
