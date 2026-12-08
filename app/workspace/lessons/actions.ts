"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { database } from "../../../lib/supabase";
import { providers, type AIProvider } from "../../../lib/ai-credentials";
import { parseLessonInput, parseLessonSections, type TemplateSection } from "../../../lib/lessons";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type RequestState = { error: "invalid" | "credential" | "quota" | "quota_config" | "conflict" | "save" | null; draftId: string | null };
export type EditorState = { error: "invalid" | "conflict" | "missing" | "save" | null; version: number | null };
export type ExportRequestState = { error: "invalid" | "empty" | "conflict" | "missing" | "save" | null; jobId: string | null };
export type ExportRetryState = { error: "not_retryable" | "missing" | "save" | null; retriedAt: number | null };

function requestError(message: string): RequestState["error"] {
  if (message.includes("quota_unconfigured")) return "quota_config";
  if (message.includes("quota_exceeded")) return "quota";
  if (message.includes("credential_missing")) return "credential";
  if (message.includes("request_conflict")) return "conflict";
  return "save";
}

export async function requestLesson(_previous: RequestState, form: FormData): Promise<RequestState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const input = parseLessonInput(form);
  const provider = String(form.get("provider") ?? "");
  const model = String(form.get("model") ?? "");
  const requestId = String(form.get("request_id") ?? "");
  const draftId = String(form.get("draft_id") ?? "");
  if (!input || !providers.includes(provider as AIProvider) || !model || model.length > 160 ||
    !uuid.test(requestId) || (draftId && !uuid.test(draftId))) return { error: "invalid", draftId: null };
  const { data: template, error: templateError } = await db.from("lesson_templates")
    .select("code,mode,version").eq("code", input.templateCode).maybeSingle();
  if (templateError || !template || template.mode !== input.mode || template.version !== input.templateVersion)
    return { error: "invalid", draftId: null };
  const { data: credential, error: credentialError } = await db.from("ai_credentials")
    .select("provider,model").eq("owner_id", user.id).eq("provider", provider).maybeSingle();
  if (credentialError) return { error: "save", draftId: null };
  if (!credential || credential.model !== model) return { error: "credential", draftId: null };
  let id = draftId;
  if (id) {
    const { data: existing, error } = await db.from("lesson_drafts")
      .select("mode,subject,grade,topic,periods,objectives,output_language,template_code,template_version")
      .eq("id", id).eq("owner_id", user.id).maybeSingle();
    if (error || !existing) return { error: "save", draftId: id };
    if (existing.mode !== input.mode || existing.subject !== input.subject || existing.grade !== input.grade ||
      existing.topic !== input.topic || existing.periods !== input.periods || existing.objectives !== input.objectives ||
      existing.output_language !== input.outputLanguage || existing.template_code !== input.templateCode ||
      existing.template_version !== input.templateVersion) return { error: "conflict", draftId: id };
  } else {
    const { data: draft, error } = await db.from("lesson_drafts")
      .insert({ owner_id: user.id, mode: input.mode, subject: input.subject, grade: input.grade,
        topic: input.topic, periods: input.periods, objectives: input.objectives,
        output_language: input.outputLanguage, template_code: input.templateCode, template_version: input.templateVersion })
      .select("id").single();
    if (error || !draft) return { error: "save", draftId: null };
    id = draft.id;
  }
  const { error } = await db.rpc("enqueue_lesson_job", {
    p_draft_id: id, p_request_id: requestId, p_payload: input, p_provider: provider, p_model: model,
  });
  if (error) return { error: requestError(error.message), draftId: id };
  revalidatePath("/workspace/lessons");
  redirect(`/workspace/lessons?id=${id}&lang=${lang}&status=queued`);
}

export async function saveLesson(_previous: EditorState, form: FormData): Promise<EditorState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const id = String(form.get("id") ?? "");
  const version = Number(form.get("version"));
  if (!uuid.test(id) || !Number.isInteger(version) || version < 1) return { error: "invalid", version: null };
  let raw: unknown;
  try { raw = JSON.parse(String(form.get("sections") ?? "")); }
  catch { return { error: "invalid", version: null }; }
  const { data: draft, error: draftError } = await db.from("lesson_drafts")
    .select("template_code").eq("id", id).eq("owner_id", user.id).maybeSingle();
  if (draftError) return { error: "save", version: null };
  if (!draft) return { error: "missing", version: null };
  const { data: template, error: templateError } = await db.from("lesson_templates")
    .select("sections").eq("code", draft.template_code).maybeSingle();
  if (templateError || !template) return { error: "save", version: null };
  const sections = parseLessonSections(raw, template.sections as TemplateSection[], true);
  if (!sections) return { error: "invalid", version: null };
  const { data: saved, error } = await db.rpc("save_lesson_draft", { p_id: id, p_version: version, p_sections: sections });
  if (error) return { error: "save", version: null };
  if (!saved) return { error: "conflict", version: null };
  revalidatePath("/workspace/lessons");
  return { error: null, version: saved.version };
}

export async function retryLesson(form: FormData) {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const id = String(form.get("id") ?? "");
  const jobId = String(form.get("job_id") ?? "");
  if (!uuid.test(id) || !uuid.test(jobId)) redirect(`/workspace/lessons?lang=${lang}&status=error`);
  const { data: job } = await db.from("lesson_jobs").select("id,draft_id").eq("id", jobId).eq("owner_id", user.id).maybeSingle();
  if (!job || job.draft_id !== id) redirect(`/workspace/lessons?id=${id}&lang=${lang}&status=error`);
  const { error } = await db.rpc("retry_lesson_job", { p_job_id: jobId });
  revalidatePath("/workspace/lessons");
  redirect(`/workspace/lessons?id=${id}&lang=${lang}&status=${error ? "error" : "queued"}`);
}

export async function deleteLesson(form: FormData) {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const id = String(form.get("id") ?? "");
  if (!uuid.test(id)) redirect(`/workspace/lessons?lang=${lang}&status=error`);
  const { data: exportRows } = await db.from("export_files")
    .select("id,file_path").eq("owner_id", user.id).eq("target_kind", "lesson").eq("target_id", id);
  const { data, error } = await db.from("lesson_drafts").delete().eq("id", id).eq("owner_id", user.id).select("id").maybeSingle();
  if (error || !data) redirect(`/workspace/lessons?lang=${lang}&status=error`);
  if (exportRows && exportRows.length > 0) {
    await db.storage.from("exported_files").remove(exportRows.map(row => row.file_path));
    await db.from("export_files").delete().eq("owner_id", user.id).in("id", exportRows.map(row => row.id));
  }
  revalidatePath("/workspace/lessons");
  redirect(`/workspace/lessons?lang=${lang}&status=deleted`);
}

function exportRequestError(message: string): ExportRequestState["error"] {
  if (message.includes("empty_draft")) return "empty";
  if (message.includes("version_conflict") || message.includes("request_conflict")) return "conflict";
  if (message.includes("draft_missing") || message.includes("template_missing")) return "missing";
  return "save";
}

export async function requestLessonExport(
  _previous: ExportRequestState,
  form: FormData,
): Promise<ExportRequestState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const draftId = String(form.get("draft_id") ?? "");
  const draftVersion = Number(form.get("draft_version"));
  const format = form.get("format");
  const requestId = String(form.get("request_id") ?? "");
  if (
    !uuid.test(draftId) ||
    !Number.isInteger(draftVersion) ||
    draftVersion < 1 ||
    (format !== "docx" && format !== "pdf") ||
    !uuid.test(requestId)
  ) {
    return { error: "invalid", jobId: null };
  }
  const { data: job, error } = await db.rpc("enqueue_lesson_export", {
    p_draft_id: draftId,
    p_draft_version: draftVersion,
    p_format: format,
    p_request_id: requestId,
  });
  if (error || !job) return { error: exportRequestError(error?.message ?? ""), jobId: null };
  revalidatePath("/workspace/lessons");
  return { error: null, jobId: (job as { id: string }).id };
}

export async function retryLessonExport(
  _previous: ExportRetryState,
  form: FormData,
): Promise<ExportRetryState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const id = String(form.get("id") ?? "");
  const jobId = String(form.get("job_id") ?? "");
  if (!uuid.test(id) || !uuid.test(jobId)) return { error: "missing", retriedAt: null };
  const { data: job, error: jobError } = await db.from("export_jobs")
    .select("id,target_kind,target_id")
    .eq("id", jobId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (jobError || !job || job.target_kind !== "lesson" || job.target_id !== id) {
    return { error: "missing", retriedAt: null };
  }
  const { error } = await db.rpc("retry_export_job", { p_job_id: jobId });
  if (error) {
    const code = error.message.includes("not_retryable") ? "not_retryable"
      : error.message.includes("draft_missing") || error.message.includes("job_missing") ? "missing" : "save";
    return { error: code, retriedAt: null };
  }
  revalidatePath("/workspace/lessons");
  return { error: null, retriedAt: Date.now() };
}

export async function deleteLessonExportFile(form: FormData) {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const draftId = String(form.get("draft_id") ?? "");
  const fileId = String(form.get("file_id") ?? "");
  if (!uuid.test(draftId) || !uuid.test(fileId)) {
    redirect(`/workspace/lessons?lang=${lang}&status=error`);
  }
  const { data: file, error: fetchError } = await db.from("export_files")
    .select("id,file_path,target_id")
    .eq("id", fileId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (fetchError || !file || file.target_id !== draftId) {
    redirect(`/workspace/lessons?id=${draftId}&lang=${lang}&export_status=error#lesson-export`);
  }
  const { error: storageError } = await db.storage.from("exported_files").remove([file.file_path]);
  if (storageError) {
    redirect(`/workspace/lessons?id=${draftId}&lang=${lang}&export_status=error#lesson-export`);
  }
  const { error: deleteError } = await db.from("export_files")
    .delete()
    .eq("id", fileId)
    .eq("owner_id", user.id);
  if (deleteError) {
    redirect(`/workspace/lessons?id=${draftId}&lang=${lang}&export_status=error#lesson-export`);
  }
  revalidatePath("/workspace/lessons");
  redirect(`/workspace/lessons?id=${draftId}&lang=${lang}&export_status=deleted#lesson-export`);
}
