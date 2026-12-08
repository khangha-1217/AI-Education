import { message } from "../../../../lib/i18n";
import Link from "next/link";
import { redirect } from "next/navigation";
import { database } from "../../../../lib/supabase";
import type { ImportedCandidate } from "../../../../lib/import-questions";
import { deleteQuestionSource, retryQuestionImport } from "./actions";
import { ImportUploader } from "./uploader";
import { ImportReview } from "./review";
import { PasteFallback } from "./paste-fallback";
import { ImportStatus } from "./status";
import actions from "../../../ui/actions.module.css";
import notices from "../../../ui/notices.module.css";
import surfaces from "../../../ui/surfaces.module.css";
import styles from "./import.module.css";

type Source = { id: string; filename: string; kind: "docx" | "pdf"; status: "uploading" | "ready" };
type Job = { id: string; status: "queued" | "running" | "succeeded" | "failed" | "reviewed";
  error_code: string | null; candidates: ImportedCandidate[] | null;
  flags: { hasImages?: boolean; hasFormula?: boolean; scanned?: boolean; pasted?: boolean } | null };

export default async function ImportPage({ searchParams }: {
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
  const { data, error } = await db.from("question_sources")
    .select("id,filename,kind,status").eq("owner_id", user.id).order("created_at", { ascending: false });
  if (error) throw error;
  const sources = (data ?? []) as Source[];
  const selected = sources.find(item => item.id === params.id) ?? null;
  const { data: jobs, error: jobError } = selected ? await db.from("question_import_jobs")
    .select("id,status,error_code,candidates,flags").eq("owner_id", user.id).eq("source_id", selected.id)
    .limit(1) : { data: null, error: null };
  if (jobError) throw jobError;
  const job = ((jobs ?? []) as Job[])[0] ?? null;
  return <main className={styles.main} lang={lang}><div className={styles.content}>
    <div className={styles.bar}>
      <Link className={actions.text} href={`/workspace/questions?lang=${lang}`}>{message(en ? "en" : "vi", "workspace.questions.import.page.question_bank")}</Link>
      <Link className={actions.text} href={`/workspace/questions/import?lang=${en ? "vi" : "en"}${selected ? `&id=${selected.id}` : ""}`}>
        {message(en ? "en" : "vi", "workspace.questions.import.page.switch_language")}
      </Link>
    </div>
    <h1 className={styles.title}>{message(en ? "en" : "vi", "workspace.questions.import.page.import_questions")}</h1>
    {params.status === "deleted" && <p role="status" className={`${notices.notice} ${notices.success}`}>{message(en ? "en" : "vi", "workspace.questions.import.page.source_file_deleted")}</p>}
    {params.status === "error" && <p role="alert" className={`${notices.notice} ${notices.error}`}>{message(en ? "en" : "vi", "workspace.questions.import.page.could_not_complete_that_action")}</p>}
    {params.id && !selected && <p role="alert" className={`${notices.notice} ${notices.error}`}>{message(en ? "en" : "vi", "workspace.questions.import.page.source_file_not_found")}</p>}
    <div className={styles.layout}>
      <section className={surfaces.panel} aria-labelledby="source-list-heading">
        <h2 id="source-list-heading" className={styles.heading}>{message(en ? "en" : "vi", "workspace.questions.import.page.source_files")}</h2>
        {sources.length === 0 && <p>{message(en ? "en" : "vi", "workspace.questions.import.page.no_source_files_yet")}</p>}
        {sources.map(source => <article className={surfaces.row} key={source.id}>
          <h3 className={styles.itemTitle}>{source.filename}</h3>
          <p>{source.status === "ready" ? (message(en ? "en" : "vi", "workspace.questions.import.page.uploaded")) : (message(en ? "en" : "vi", "workspace.questions.import.page.upload_incomplete"))}</p>
          <div className={styles.actions}>
            <Link className={actions.text} href={`/workspace/questions/import?id=${source.id}&lang=${lang}#import-review`}>{message(en ? "en" : "vi", "workspace.questions.import.page.open")}</Link>
            {source.status === "ready" && <a className={actions.text} href={`/workspace/questions/import/${source.id}/download`}>
              {message(en ? "en" : "vi", "workspace.questions.import.page.download")}</a>}
            <form action={deleteQuestionSource}><input type="hidden" name="id" value={source.id} />
              <input type="hidden" name="lang" value={lang} /><button className={actions.secondary}>{message(en ? "en" : "vi", "workspace.questions.import.page.delete_file")}</button></form>
          </div>
        </article>)}
      </section>
      <div className={styles.work}>
        <ImportUploader en={en} />
        {selected && <section className={surfaces.panel} id="import-review" aria-labelledby="import-review-heading">
          <h2 id="import-review-heading" className={styles.heading}>{selected.filename}</h2>
          <ImportStatus en={en} status={job?.status ?? null} errorCode={job?.error_code ?? null} />
          {job?.status === "failed" && ["temporary", "processing"].includes(job.error_code ?? "") && <form action={retryQuestionImport}>
            <input type="hidden" name="id" value={selected.id} /><input type="hidden" name="job_id" value={job.id} />
            <input type="hidden" name="lang" value={lang} /><button className={actions.secondary}>{message(en ? "en" : "vi", "workspace.questions.import.page.retry_extraction")}</button>
          </form>}
          {job?.status === "failed" && ["scan", "no_questions"].includes(job.error_code ?? "") && <PasteFallback en={en} sourceId={selected.id} jobId={job.id} />}
          {job?.status === "succeeded" && job.flags && <>
            {(job.flags.hasImages || job.flags.hasFormula) && <p role="status" className={`${notices.notice} ${notices.info}`}>
              {message(en ? "en" : "vi", "workspace.questions.import.page.the_source_contains_images_or_formulas_review_and_add")}
            </p>}
            <ImportReview key={job.id} en={en} jobId={job.id} candidates={job.candidates ?? []} />
          </>}
          {job?.status === "reviewed" && <p role="status" className={`${notices.notice} ${notices.success}`}>
            {message(en ? "en" : "vi", "workspace.questions.import.page.selected_questions_were_added_to_your_bank")}
          </p>}
        </section>}
      </div>
    </div>
  </div></main>;
}
