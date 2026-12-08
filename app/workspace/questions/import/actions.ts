"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { database } from "../../../../lib/supabase";
import { parseQuestion, type QuestionInput } from "../../../../lib/questions";
import { extractCandidates, MAX_IMPORT_BYTES, sourceKind, type ImportedCandidate } from "../../../../lib/import-questions";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type StartResult = { sourceId: string; path: string; kind: "docx" | "pdf"; error: null } |
  { sourceId: null; path: null; kind: null; error: "invalid" | "save" };

export async function beginQuestionImport(filename: string, size: number, mime: string): Promise<StartResult> {
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");
  const kind = filename.toLocaleLowerCase().endsWith(".docx") ? "docx"
    : filename.toLocaleLowerCase().endsWith(".pdf") ? "pdf" : null;
  const expectedMime = kind === "pdf" ? "application/pdf"
    : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (!kind || !filename || filename.length > 255 || /[\\/\x00-\x1f]/.test(filename) ||
    !Number.isInteger(size) || size < 1 || size > MAX_IMPORT_BYTES ||
    (mime && mime !== expectedMime && mime !== "application/octet-stream"))
    return { sourceId: null, path: null, kind: null, error: "invalid" };
  const id = randomUUID();
  const path = `${user.id}/${id}/source.${kind}`;
  const { error } = await db.from("question_sources").insert({ id, owner_id: user.id, filename,
    kind, file_size: size, file_path: path });
  if (error) return { sourceId: null, path: null, kind: null, error: "save" };
  return { sourceId: id, path, kind, error: null };
}

export async function completeQuestionImport(sourceId: string, lang: "vi" | "en") {
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  if (!uuid.test(sourceId)) return { error: "invalid" as const };
  const { data: source, error } = await db.from("question_sources")
    .select("id,filename,file_path,file_size,kind,status").eq("id", sourceId).eq("owner_id", user.id).maybeSingle();
  if (error || !source) return { error: "missing" as const };
  const { data: file, error: downloadError } = await db.storage.from("question_sources").download(source.file_path);
  if (downloadError || !file) return { error: "upload" as const };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length !== source.file_size || bytes.length > MAX_IMPORT_BYTES || sourceKind(source.filename, bytes) !== source.kind)
    return { error: "invalid" as const };
  if (source.status === "uploading") {
    const { error: readyError } = await db.rpc("mark_question_source_ready", { p_id: sourceId });
    if (readyError) return { error: "save" as const };
  }
  const { error: queueError } = await db.rpc("enqueue_question_import", { p_source_id: sourceId });
  if (queueError) return { error: "save" as const };
  revalidatePath("/workspace/questions/import");
  return { error: null };
}

export type ReviewState = { error: "invalid" | "conflict" | "save" | null; saved: boolean };
export async function confirmQuestionImport(_previous: ReviewState, form: FormData): Promise<ReviewState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const jobId = String(form.get("job_id") ?? "");
  if (!uuid.test(jobId)) return { error: "invalid", saved: false };
  const { data: job, error: jobError } = await db.from("question_import_jobs")
    .select("status,candidates").eq("id", jobId).eq("owner_id", user.id).maybeSingle();
  if (jobError || !job || job.status !== "succeeded") return { error: "conflict", saved: false };
  let raw: unknown;
  try { raw = JSON.parse(String(form.get("candidates") ?? "")); }
  catch { return { error: "invalid", saved: false }; }
  if (!Array.isArray(raw) || raw.length > 100) return { error: "invalid", saved: false };
  const originals = new Set((job.candidates as ImportedCandidate[]).map(item => item.id));
  const seen = new Set<string>();
  const selected: QuestionInput[] = [];
  for (const item of raw as ImportedCandidate[]) {
    if (!item || typeof item.id !== "string" || !originals.has(item.id) || seen.has(item.id))
      return { error: "invalid", saved: false };
    seen.add(item.id);
    if (!item.selected) continue;
    const question = new FormData();
    for (const key of ["topic", "kind", "difficulty", "prompt", "grading_guide"] as const)
      question.set(key, typeof item[key] === "string" ? item[key] : "");
    if (Array.isArray(item.options)) item.options.slice(0, 4).forEach((option, index) => question.set(`option_${index}`, String(option)));
    if (typeof item.answer_index === "number") question.set("answer_index", String(item.answer_index));
    const parsed = parseQuestion(question);
    if (!parsed) return { error: "invalid", saved: false };
    selected.push(parsed);
  }
  if (selected.length === 0) return { error: "invalid", saved: false };
  const { error } = await db.rpc("confirm_question_import", { p_job_id: jobId, p_questions: selected });
  if (error) return { error: "save", saved: false };
  revalidatePath("/workspace/questions");
  revalidatePath("/workspace/questions/import");
  redirect(`/workspace/questions?lang=${lang}&status=imported`);
}

export type PasteState = { error: "invalid" | "save" | null };
export async function pasteQuestionText(_previous: PasteState, form: FormData): Promise<PasteState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const jobId = String(form.get("job_id") ?? "");
  const sourceId = String(form.get("source_id") ?? "");
  const text = String(form.get("text") ?? "");
  if (!uuid.test(jobId) || !uuid.test(sourceId) || !text || text.length > 100000)
    return { error: "invalid" };
  const { data: job } = await db.from("question_import_jobs").select("source_id,status,error_code")
    .eq("id", jobId).eq("owner_id", user.id).maybeSingle();
  if (!job || job.source_id !== sourceId || job.status !== "failed" || !["scan", "no_questions"].includes(job.error_code))
    return { error: "invalid" };
  const candidates = extractCandidates(text);
  if (!candidates.length) return { error: "invalid" };
  const { data, error } = await db.rpc("set_pasted_question_candidates", { p_job_id: jobId, p_candidates: candidates });
  if (error || !data) return { error: "save" };
  revalidatePath("/workspace/questions/import");
  redirect(`/workspace/questions/import?id=${sourceId}&lang=${lang}`);
}

export async function retryQuestionImport(form: FormData) {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const id = String(form.get("id") ?? "");
  const jobId = String(form.get("job_id") ?? "");
  if (!uuid.test(id) || !uuid.test(jobId)) redirect(`/workspace/questions/import?lang=${lang}&status=error`);
  const { data: job } = await db.from("question_import_jobs").select("source_id")
    .eq("id", jobId).eq("owner_id", user.id).maybeSingle();
  if (!job || job.source_id !== id) redirect(`/workspace/questions/import?id=${id}&lang=${lang}&status=error`);
  const { error } = await db.rpc("retry_question_import", { p_job_id: jobId });
  revalidatePath("/workspace/questions/import");
  redirect(`/workspace/questions/import?id=${id}&lang=${lang}&status=${error ? "error" : "queued"}`);
}

export async function deleteQuestionSource(form: FormData) {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const id = String(form.get("id") ?? "");
  if (!uuid.test(id)) redirect(`/workspace/questions/import?lang=${lang}&status=error`);
  const { data: source } = await db.from("question_sources").select("file_path")
    .eq("id", id).eq("owner_id", user.id).maybeSingle();
  if (!source) redirect(`/workspace/questions/import?lang=${lang}&status=error`);
  const { error: removeError } = await db.storage.from("question_sources").remove([source.file_path]);
  if (removeError) redirect(`/workspace/questions/import?id=${id}&lang=${lang}&status=error`);
  const { error } = await db.from("question_sources").delete().eq("id", id).eq("owner_id", user.id);
  if (error) redirect(`/workspace/questions/import?id=${id}&lang=${lang}&status=error`);
  revalidatePath("/workspace/questions/import");
  redirect(`/workspace/questions/import?lang=${lang}&status=deleted`);
}
