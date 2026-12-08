import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { AIProvider } from "../../../lib/ai-credentials";
import type { ExamDraft } from "../../../lib/exams";
import type { ExamSuggestionJob } from "../../../lib/exam-suggestions";
import { message } from "../../../lib/i18n";
import { database } from "../../../lib/supabase";
import actions from "../../ui/actions.module.css";
import notices from "../../ui/notices.module.css";
import surfaces from "../../ui/surfaces.module.css";
import { deleteExam } from "./actions";
import type { ExamExportFile, ExamExportJob } from "./exam-export";
import { ExamWorkbench } from "./exam-workbench";
import styles from "./exams.module.css";

export default async function ExamsPage({ searchParams }: {
  searchParams: Promise<{ id?: string; lang?: string; status?: string; export_status?: string }>;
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
  const [
    { data, error },
    { data: topics, error: topicsError },
    { data: keyRows, error: keyError },
    { data: quota, error: quotaError },
  ] = await Promise.all([
    db.from("exam_drafts")
      .select("id,title,matrix,questions,version")
      .eq("owner_id", user.id)
      .order("updated_at", { ascending: false }),
    db.from("question_bank")
      .select("topic")
      .eq("owner_id", user.id)
      .order("topic"),
    db.from("ai_credentials")
      .select("provider,model")
      .eq("owner_id", user.id)
      .order("provider"),
    db.from("ai_quota_limits")
      .select("monthly_limit")
      .eq("owner_id", user.id)
      .maybeSingle(),
  ]);
  if (error || topicsError || keyError || quotaError) {
    throw error ?? topicsError ?? keyError ?? quotaError;
  }
  const drafts = (data ?? []) as ExamDraft[];
  const editing = drafts.find(item => item.id === params.id) ?? null;
  const availableTopics = [...new Set((topics ?? []).map(item => item.topic))];
  const configured = (keyRows ?? []) as Array<{ provider: AIProvider; model: string }>;

  const [{ data: jobs, error: jobError }, { data: exportJobs, error: exportJobError }, { data: exportFileRows, error: exportFileError }] = editing
    ? await Promise.all([
        db.from("exam_suggestion_jobs")
          .select("id,draft_id,draft_version,request_id,payload,provider,model,prompt_version,output_schema_version,status,error_code,result,review")
          .eq("owner_id", user.id)
          .eq("draft_id", editing.id)
          .order("created_at", { ascending: false })
          .limit(1),
        db.from("export_jobs")
          .select("id,format,target_version,status,error_code")
          .eq("owner_id", user.id)
          .eq("target_kind", "exam")
          .eq("target_id", editing.id)
          .order("created_at", { ascending: false })
          .limit(1),
        db.from("export_files")
          .select("id,role,format,target_version,filename,file_size")
          .eq("owner_id", user.id)
          .eq("target_kind", "exam")
          .eq("target_id", editing.id)
          .order("created_at", { ascending: false }),
      ])
    : [{ data: null, error: null }, { data: null, error: null }, { data: null, error: null }];
  if (jobError || exportJobError || exportFileError) {
    throw jobError ?? exportJobError ?? exportFileError;
  }
  const job = ((jobs ?? []) as ExamSuggestionJob[])[0] ?? null;
  const exportJob = ((exportJobs ?? []) as ExamExportJob[])[0] ?? null;
  const exportFiles = (exportFileRows ?? []) as ExamExportFile[];

  return <main className={styles.main} lang={lang}>
    <div className={styles.content}>
      <div className={styles.bar}>
        <Link className={actions.text} href={`/workspace?lang=${lang}`}>{message(en ? "en" : "vi", "workspace.exams.page.workspace")}</Link>
        <Link className={actions.text} href={`/workspace/exams?lang=${en ? "vi" : "en"}${editing ? `&id=${editing.id}` : ""}`}>
          {message(en ? "en" : "vi", "workspace.exams.page.switch_language")}
        </Link>
      </div>
      <h1 className={styles.title}>{message(en ? "en" : "vi", "workspace.exams.page.exam_matrix")}</h1>
      {params.status === "saved" && <p role="status" className={`${notices.notice} ${notices.success}`}>{message(en ? "en" : "vi", "workspace.exams.page.draft_saved")}</p>}
      {params.status === "deleted" && <p role="status" className={`${notices.notice} ${notices.success}`}>{message(en ? "en" : "vi", "workspace.exams.page.draft_deleted")}</p>}
      {(params.status === "error" || params.status === "missing") && <p role="alert" className={`${notices.notice} ${notices.error}`}>{message(en ? "en" : "vi", "workspace.exams.page.could_not_delete_this_draft")}</p>}
      {params.id && !editing && <p role="alert" className={`${notices.notice} ${notices.error}`}>{message(en ? "en" : "vi", "workspace.exams.page.draft_not_found")}</p>}
      {availableTopics.length === 0 && <p role="status" className={`${notices.notice} ${notices.info}`}>
        {message(en ? "en" : "vi", "workspace.exams.page.your_question_bank_is_empty_add_questions_to_assemble")}{" "}
        <Link className={actions.text} href={`/workspace/questions?lang=${lang}`}>{message(en ? "en" : "vi", "workspace.exams.page.open_question_bank")}</Link>
      </p>}
      <div className={styles.layout}>
        <section className={surfaces.panel} aria-labelledby="drafts-heading">
          <h2 id="drafts-heading" className={styles.sectionTitle}>{message(en ? "en" : "vi", "workspace.exams.page.saved_drafts")}</h2>
          {drafts.length === 0 && <p>{message(en ? "en" : "vi", "workspace.exams.page.no_exam_drafts_yet")}</p>}
          {drafts.map(item => <article className={surfaces.row} key={item.id}>
            <h3 className={styles.itemTitle}>{item.title}</h3>
            <p>{message(en ? "en" : "vi", "workspace.exams.page.questions", { value1: item.questions.length })}</p>
            <div className={styles.actions}>
              <Link className={actions.text} href={`/workspace/exams?id=${item.id}&lang=${lang}#exam-editor`}>{message(en ? "en" : "vi", "workspace.exams.page.edit")}</Link>
              <form action={deleteExam}><input type="hidden" name="id" value={item.id} /><input type="hidden" name="lang" value={lang} />
                <button className={actions.secondary}>{message(en ? "en" : "vi", "workspace.exams.page.delete")}</button></form>
            </div>
          </article>)}
        </section>
        <ExamWorkbench
          key={editing?.id ?? "new"}
          editing={editing}
          en={en}
          topics={availableTopics}
          configured={configured}
          quotaReady={Boolean(quota)}
          requestId={randomUUID()}
          exportRequestId={randomUUID()}
          exportStatus={params.export_status}
          job={job}
          exportJob={exportJob}
          exportFiles={exportFiles}
        />
      </div>
    </div>
  </main>;
}
