import { message } from "../../../lib/i18n";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";
import { database } from "../../../lib/supabase";
import type { AIProvider } from "../../../lib/ai-credentials";
import type { LessonMode, LessonSection, TemplateSection } from "../../../lib/lessons";
import { deleteLesson, retryLesson } from "./actions";
import { LessonRequestForm } from "./request-form";
import { LessonWorkbench } from "./lesson-workbench";
import { type LessonExportFile, type LessonExportJob } from "./lesson-export";
import { JobStatus } from "./job-status";
import actions from "../../ui/actions.module.css";
import notices from "../../ui/notices.module.css";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./lessons.module.css";

type Template = { code: string; mode: LessonMode; source: string; version: number; sections: TemplateSection[] };
type Draft = { id: string; mode: LessonMode; subject: string; grade: string; topic: string; periods: number;
  objectives: string; output_language: "vi" | "en"; template_code: string; template_version: number;
  sections: LessonSection[]; version: number };
type Job = { id: string; status: "queued" | "running" | "succeeded" | "failed"; error_code: string | null; result: LessonSection[] | null };

export default async function LessonsPage({ searchParams }: {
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
  const [{ data: templateRows, error: templateError }, { data: draftRows, error: draftError },
    { data: keyRows, error: keyError }, { data: quota, error: quotaError }] = await Promise.all([
    db.from("lesson_templates").select("code,mode,source,version,sections"),
    db.from("lesson_drafts").select("id,mode,subject,grade,topic,periods,objectives,output_language,template_code,template_version,sections,version")
      .eq("owner_id", user.id).order("updated_at", { ascending: false }),
    db.from("ai_credentials").select("provider,model").eq("owner_id", user.id).order("provider"),
    db.from("ai_quota_limits").select("monthly_limit").eq("owner_id", user.id).maybeSingle(),
  ]);
  if (templateError || draftError || keyError || quotaError) throw templateError ?? draftError ?? keyError ?? quotaError;
  const templates = (templateRows ?? []) as Template[];
  const drafts = (draftRows ?? []) as Draft[];
  const configured = (keyRows ?? []) as Array<{ provider: AIProvider; model: string }>;
  const editing = drafts.find(item => item.id === params.id) ?? null;
  const [
    { data: jobs, error: jobError },
    { data: exportJobs, error: exportJobError },
    { data: exportFileRows, error: exportFileError },
  ] = editing
    ? await Promise.all([
        db.from("lesson_jobs")
          .select("id,status,error_code,result")
          .eq("owner_id", user.id)
          .eq("draft_id", editing.id)
          .order("created_at", { ascending: false })
          .limit(1),
        db.from("export_jobs")
          .select("id,format,target_version,status,error_code")
          .eq("owner_id", user.id)
          .eq("target_kind", "lesson")
          .eq("target_id", editing.id)
          .order("created_at", { ascending: false })
          .limit(1),
        db.from("export_files")
          .select("id,format,target_version,filename,file_size")
          .eq("owner_id", user.id)
          .eq("target_kind", "lesson")
          .eq("target_id", editing.id)
          .order("created_at", { ascending: false }),
      ])
    : [{ data: null, error: null }, { data: null, error: null }, { data: null, error: null }];
  if (jobError || exportJobError || exportFileError) {
    throw jobError ?? exportJobError ?? exportFileError;
  }
  const job = ((jobs ?? []) as Job[])[0] ?? null;
  const exportJob = ((exportJobs ?? []) as LessonExportJob[])[0] ?? null;
  const exportFiles = (exportFileRows ?? []) as LessonExportFile[];
  const template = templates.find(item => item.code === editing?.template_code) ?? null;
  return <main className={styles.main} lang={lang}><div className={styles.content}>
    <div className={styles.bar}>
      <Link className={actions.text} href={`/workspace?lang=${lang}`}>{message(en ? "en" : "vi", "workspace.lessons.page.workspace")}</Link>
      <Link className={actions.text} href={`/workspace/lessons?lang=${en ? "vi" : "en"}${editing ? `&id=${editing.id}` : ""}`}>
        {message(en ? "en" : "vi", "workspace.lessons.page.switch_language")}
      </Link>
    </div>
    <h1 className={styles.title}>{message(en ? "en" : "vi", "workspace.lessons.page.lesson_plans")}</h1>
    {params.status === "deleted" && <p role="status" className={`${notices.notice} ${notices.success}`}>{message(en ? "en" : "vi", "workspace.lessons.page.draft_deleted")}</p>}
    {params.status === "error" && <p role="alert" className={`${notices.notice} ${notices.error}`}>{message(en ? "en" : "vi", "workspace.lessons.page.could_not_complete_that_action")}</p>}
    {params.id && !editing && <p role="alert" className={`${notices.notice} ${notices.error}`}>{message(en ? "en" : "vi", "workspace.lessons.page.draft_not_found")}</p>}
    {!quota && <p role="status" className={`${notices.notice} ${notices.info}`}>{message(en ? "en" : "vi", "workspace.lessons.page.your_monthly_ai_limit_is_not_configured_yet_ask")}</p>}
    <div className={styles.layout}>
      <section className={surfaces.panel} aria-labelledby="lesson-history-heading">
        <h2 className={styles.heading} id="lesson-history-heading">{message(en ? "en" : "vi", "workspace.lessons.page.draft_history")}</h2>
        {drafts.length === 0 && <p>{message(en ? "en" : "vi", "workspace.lessons.page.no_lesson_drafts_yet")}</p>}
        {drafts.map(item => <article className={surfaces.row} key={item.id}>
          <h3 className={styles.itemTitle}>{item.topic}</h3>
          <p>{item.subject} · {message(en ? "en" : "vi", "workspace.lessons.page.grade")} {item.grade} · {item.mode === "full" ? (message(en ? "en" : "vi", "workspace.lessons.page.full_plan")) : (message(en ? "en" : "vi", "workspace.lessons.page.outline"))}</p>
          <div className={styles.actions}>
            <Link className={actions.text} href={`/workspace/lessons?id=${item.id}&lang=${lang}#lesson-editor`}>{message(en ? "en" : "vi", "workspace.lessons.page.open")}</Link>
            <form action={deleteLesson}><input type="hidden" name="id" value={item.id} /><input type="hidden" name="lang" value={lang} />
              <button className={actions.secondary}>{message(en ? "en" : "vi", "workspace.lessons.page.delete")}</button></form>
          </div>
        </article>)}
      </section>
      <div className={styles.work}>
        {editing
          ? <Link className={actions.secondary} href={`/workspace/lessons?lang=${lang}`}>
            {message(en ? "en" : "vi", "workspace.lessons.page.create_another_lesson")}
          </Link>
          : <LessonRequestForm key="new" en={en} requestId={randomUUID()} templates={templates} configured={configured} quotaReady={Boolean(quota)} editing={null} />}
        {editing && template && <>
          <section className={surfaces.panel} aria-labelledby="task-heading">
            <h2 className={styles.heading} id="task-heading">{message(en ? "en" : "vi", "workspace.lessons.page.generation_task")}</h2>
            <JobStatus en={en} status={job?.status ?? null} errorCode={job?.error_code ?? null} />
            {job?.status === "failed" && ["temporary", "rate_limit"].includes(job.error_code ?? "") && <form action={retryLesson}>
              <input type="hidden" name="id" value={editing.id} /><input type="hidden" name="job_id" value={job.id} />
              <input type="hidden" name="lang" value={lang} /><button className={actions.secondary}>{message(en ? "en" : "vi", "workspace.lessons.page.retry_task")}</button>
            </form>}
          </section>
          <LessonWorkbench
            key={editing.id}
            en={en}
            draft={editing}
            template={template}
            suggestion={job?.status === "succeeded" ? job.result : null}
            exportRequestId={randomUUID()}
            exportStatus={params.export_status}
            exportJob={exportJob}
            exportFiles={exportFiles}
          />
        </>}
      </div>
    </div>
  </div></main>;
}
