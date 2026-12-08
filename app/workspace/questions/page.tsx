import { message } from "../../../lib/i18n";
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
  const status = params.status === "saved" ? (message(en ? "en" : "vi", "workspace.questions.page.question_saved"))
    : params.status === "deleted" ? (message(en ? "en" : "vi", "workspace.questions.page.question_deleted"))
    : params.status === "imported" ? (message(en ? "en" : "vi", "workspace.questions.page.selected_questions_were_added_to_your_bank"))
    : null;

  return (
    <main className={styles.main} lang={lang}>
      <div className={styles.content}>
        <div className={styles.bar}>
          <Link className={actions.text} href={`/workspace?lang=${lang}`}>{message(en ? "en" : "vi", "workspace.questions.page.workspace")}</Link>
          <Link className={actions.text} href={`/workspace/questions?lang=${en ? "vi" : "en"}${editing ? `&id=${editing.id}` : ""}`}>
            {message(en ? "en" : "vi", "workspace.questions.page.switch_language")}
          </Link>
        </div>
        <h1 className={styles.title}>{message(en ? "en" : "vi", "workspace.questions.page.question_bank")}</h1>
        {status && <p className={`${notices.notice} ${notices.success} ${styles.pageNotice}`} role="status">{status}</p>}
        {params.id && !editing && <p className={`${notices.notice} ${notices.error} ${styles.pageNotice}`} role="alert">{message(en ? "en" : "vi", "workspace.questions.page.question_not_found")}</p>}
        {(params.status === "error" || params.status === "missing") && (
          <p className={`${notices.notice} ${notices.error} ${styles.pageNotice}`} role="alert">{message(en ? "en" : "vi", "workspace.questions.page.could_not_delete_this_question")}</p>
        )}
        <div className={styles.layout}>
          <section className={`${surfaces.panel} ${styles.list}`} aria-labelledby="question-list-heading">
            <div className={styles.listHead}>
              <h2 className={styles.sectionTitle} id="question-list-heading" tabIndex={-1}>{message(en ? "en" : "vi", "workspace.questions.page.saved_questions")}</h2>
              <a className={`${actions.text} ${styles.narrowLink}`} href="#editor-heading">{message(en ? "en" : "vi", "workspace.questions.page.go_to_form")}</a>
              {editing && <Link className={actions.text} href={`/workspace/questions?lang=${lang}#editor-heading`}>
                {message(en ? "en" : "vi", "workspace.questions.page.new_question")}
              </Link>}
              <Link className={actions.text} href={`/workspace/questions/import?lang=${lang}`}>
                {message(en ? "en" : "vi", "workspace.questions.page.import_docx_or_pdf")}
              </Link>
            </div>
            {items.length === 0 && <p className={styles.empty}>{message(en ? "en" : "vi", "workspace.questions.page.no_questions_yet")}</p>}
            {items.map((item) => (
              <article className={`${surfaces.row} ${styles.row} ${editing?.id === item.id ? styles.selected : ""}`} key={item.id}>
                {editing?.id === item.id && <span className={styles.selectedText}>{message(en ? "en" : "vi", "workspace.questions.page.editing")}</span>}
                <p className={styles.prompt}>{item.prompt}</p>
                <p className={styles.meta}>{item.topic} · {item.kind === "essay" ? (message(en ? "en" : "vi", "workspace.questions.page.essay")) : (message(en ? "en" : "vi", "workspace.questions.page.multiple_choice"))}</p>
                <div className={styles.rowActions}>
                  <Link className={actions.text} href={`/workspace/questions?id=${item.id}&lang=${lang}#editor-heading`}>{message(en ? "en" : "vi", "workspace.questions.page.edit")}</Link>
                  <form action={deleteQuestion}>
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="lang" value={lang} />
                    <button className={actions.secondary}>{message(en ? "en" : "vi", "workspace.questions.page.delete")}</button>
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
