"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { database } from "../../../lib/supabase";
import { providers, type AIProvider } from "../../../lib/ai-credentials";
import {
  allocateQuestions,
  checkExamExportReadiness,
  parseMatrix,
  validateExam,
  validExamDraftQuestions,
  type CellCheck,
  type ExamDraft,
  type ExamQuestion,
} from "../../../lib/exams";
import {
  EXAM_SUGGESTION_PROMPT_VERSION,
  EXAM_SUGGESTION_SCHEMA_VERSION,
  findMissingCells,
  MAX_SUGGESTIONS_PER_REQUEST,
  normalizeQuestionFields,
  type ExamOutputLanguage,
  type ExamSuggestion,
  type ExamSuggestionJob,
  type ExamSuggestionPayload,
} from "../../../lib/exam-suggestions";
import type { Question } from "../../../lib/questions";

export type SaveExamState = {
  error: "invalid" | "save" | "conflict" | "missing" | null;
  version: number | null;
  questions?: ExamQuestion[];
  checks?: CellCheck[];
};

export type RequestSuggestionState = {
  error:
    | "invalid"
    | "credential"
    | "quota"
    | "quota_config"
    | "conflict"
    | "missing"
    | "no_missing_cells"
    | "too_many_missing"
    | "save"
    | null;
  jobId: string | null;
};

export type RetrySuggestionState = {
  error: "quota" | "quota_config" | "not_retryable" | "missing" | "save" | null;
  retriedAt: number | null;
};

export type SaveBankState = {
  error: "invalid" | "conflict" | "save" | null;
  savedIds: Record<string, string> | null;
  savedCount: number;
};

export type ExamExportRequestState = {
  error: "invalid" | "not_ready" | "conflict" | "missing" | "save" | null;
  jobId: string | null;
};

export type ExamExportRetryState = {
  error: "not_retryable" | "missing" | "save" | null;
  retriedAt: number | null;
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function suggestionJobError(message: string): RequestSuggestionState["error"] {
  if (message.includes("quota_unconfigured")) return "quota_config";
  if (message.includes("quota_exceeded")) return "quota";
  if (message.includes("credential_missing")) return "credential";
  if (message.includes("request_conflict")) return "conflict";
  if (message.includes("draft_missing")) return "missing";
  return "save";
}

function retryJobError(message: string): RetrySuggestionState["error"] {
  if (message.includes("quota_unconfigured")) return "quota_config";
  if (message.includes("quota_exceeded")) return "quota";
  if (message.includes("not_retryable")) return "not_retryable";
  if (message.includes("draft_missing") || message.includes("job_missing")) return "missing";
  return "save";
}

export async function saveExam(_previous: SaveExamState, form: FormData): Promise<SaveExamState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const id = String(form.get("id") ?? "");
  const version = Number(form.get("version"));
  const title = String(form.get("title") ?? "").trim();
  let rawMatrix: unknown;
  let rawEdits: unknown;
  try {
    rawMatrix = JSON.parse(String(form.get("matrix") ?? ""));
    rawEdits = JSON.parse(String(form.get("questions") ?? "[]"));
  } catch { return { error: "invalid", version: null }; }
  const matrix = parseMatrix(rawMatrix);
  if (!matrix || !title || title.length > 160 || (id && !uuid.test(id)) || (id && (!Number.isInteger(version) || version < 1)) || !Array.isArray(rawEdits)) {
    return { error: "invalid", version: null };
  }

  let existing: ExamDraft | null = null;
  if (id) {
    const { data, error } = await db.from("exam_drafts").select("id,title,matrix,questions,version")
      .eq("id", id).eq("owner_id", user.id).maybeSingle();
    if (error) return { error: "save", version: null };
    if (!data) return { error: "missing", version: null };
    existing = data as ExamDraft;
    if (existing.version !== version) return { error: "conflict", version: null };
  }

  const { data: bank, error: bankError } = await db.from("question_bank")
    .select("id,topic,kind,difficulty,prompt,options,answer_index,grading_guide")
    .eq("owner_id", user.id).order("id");
  if (bankError) return { error: "save", version: null };
  const candidates = bank as Question[];
  const bankSet = new Set(candidates.map(q => q.id));
  const prior = existing?.questions ?? [];
  const edits = rawEdits as ExamQuestion[];

  const priorMap = new Map(prior.map(old => [old.id, old]));
  const incomingNewAi = edits.filter(q => q && typeof q === "object" && !priorMap.has(q.id));

  // Verify any newly added AI suggestions against owned succeeded jobs without querying jobs on normal saves.
  const jobMap = new Map<string, ExamSuggestionJob>();
  if (incomingNewAi.length > 0) {
    if (!id) return { error: "invalid", version: null };
    const jobIds = [...new Set(incomingNewAi.map(q => q.suggestion_job_id).filter((jid): jid is string => typeof jid === "string" && uuid.test(jid)))];
    if (jobIds.length === 0 || incomingNewAi.some(q => q.source !== "ai" || q.ai_approved !== true || typeof q.suggestion_job_id !== "string" || !uuid.test(q.suggestion_job_id))) {
      return { error: "invalid", version: null };
    }
    const { data: jobRows, error: jobsError } = await db.from("exam_suggestion_jobs")
      .select("id,draft_id,status,result,review")
      .eq("owner_id", user.id)
      .eq("draft_id", id)
      .eq("status", "succeeded")
      .in("id", jobIds);
    if (jobsError) return { error: "save", version: null };
    for (const row of (jobRows ?? []) as ExamSuggestionJob[]) {
      jobMap.set(row.id, row);
    }
    for (const q of incomingNewAi) {
      const job = jobMap.get(q.suggestion_job_id!);
      const original = job?.result?.find(item => item.id === q.id);
      const discarded = job?.review?.discardedIds ?? [];
      if (!job || !original || discarded.includes(q.id)) return { error: "invalid", version: null };
      if (q.topic.toLocaleLowerCase() !== original.topic.toLocaleLowerCase() || q.kind !== original.kind || q.difficulty !== original.difficulty) {
        return { error: "invalid", version: null };
      }
      if (q.bank_id !== null && (!uuid.test(q.bank_id) || !bankSet.has(q.bank_id))) {
        return { error: "invalid", version: null };
      }
    }
  }

  if (!edits.every(q => {
    if (!q || typeof q !== "object" || typeof q.id !== "string" || !uuid.test(q.id)) return false;
    const old = priorMap.get(q.id);
    if (old) return old.bank_id === q.bank_id;
    return q.source === "ai" && q.ai_approved === true && typeof q.suggestion_job_id === "string" && jobMap.has(q.suggestion_job_id);
  })) {
    return { error: "invalid", version: null };
  }

  const edited = new Map(edits.map(q => [q.id, q]));
  const usedQuestionIds = new Set<string>();
  const usedBankIds = new Set<string>();
  const appliedByJob = new Map<string, Set<string>>();

  const questions: ExamQuestion[] = matrix.flatMap((cell, index) => {
    const matchesCell = (q: ExamQuestion) =>
      q.topic.toLocaleLowerCase() === cell.topic.toLocaleLowerCase() &&
      q.kind === cell.kind &&
      q.difficulty === cell.difficulty &&
      !usedQuestionIds.has(q.id) &&
      (q.bank_id === null || !usedBankIds.has(q.bank_id));

    const keptPrior = prior.filter(q => edited.has(q.id) && matchesCell(q)).slice(0, cell.count).map(q => {
      usedQuestionIds.add(q.id);
      if (q.bank_id !== null) usedBankIds.add(q.bank_id);
      const change = edited.get(q.id);
      return change
        ? {
            ...q,
            prompt: change.prompt,
            options: change.options,
            answer_index: change.answer_index,
            grading_guide: change.grading_guide,
            points: change.points,
            cell: index,
          }
        : { ...q, cell: index };
    });

    const addedAi = incomingNewAi
      .filter(q => q.cell === index && matchesCell(q))
      .slice(0, Math.max(0, cell.count - keptPrior.length))
      .map(q => {
        usedQuestionIds.add(q.id);
        if (q.bank_id !== null) usedBankIds.add(q.bank_id);
        if (q.suggestion_job_id) {
          const set = appliedByJob.get(q.suggestion_job_id) ?? new Set<string>();
          set.add(q.id);
          appliedByJob.set(q.suggestion_job_id, set);
        }
        return {
          ...q,
          topic: cell.topic,
          cell: index,
          source: "ai" as const,
          ai_approved: true,
        };
      });

    const kept = [...keptPrior, ...addedAi];
    const available = candidates.filter(q => !usedBankIds.has(q.id));
    const added = allocateQuestions([{ ...cell, count: cell.count - kept.length }], available)
      .map(q => ({ ...q, cell: index, points: cell.points / cell.count }));
    added.forEach(q => {
      usedQuestionIds.add(q.id);
      if (q.bank_id !== null) usedBankIds.add(q.bank_id);
    });
    return [...kept, ...added];
  });

  if (!validExamDraftQuestions(questions, matrix)) return { error: "invalid", version: null };
  const checks = validateExam(matrix, questions);
  const { data: saved, error } = await db.rpc("save_exam_draft", {
    p_id: id || null, p_version: id ? version : null, p_title: title, p_matrix: matrix, p_questions: questions,
  });
  if (error) return { error: "save", version: null };
  if (!saved) return { error: "conflict", version: null };

  for (const [jobId, newlyApplied] of appliedByJob.entries()) {
    const job = jobMap.get(jobId);
    if (!job) continue;
    const nextApplied = [...new Set([...(job.review?.appliedIds ?? []), ...newlyApplied])];
    const nextDiscarded = job.review?.discardedIds ?? [];
    const { error: reviewError } = await db.rpc("update_exam_suggestion_review", {
      p_job_id: jobId,
      p_applied_ids: nextApplied,
      p_discarded_ids: nextDiscarded,
    });
    if (reviewError) return { error: "save", version: saved.version, questions: saved.questions as ExamQuestion[], checks };
  }

  revalidatePath("/workspace/exams");
  if (!id) redirect(`/workspace/exams?id=${saved.id}&lang=${lang}&status=saved`);
  return { error: null, version: saved.version, questions: saved.questions as ExamQuestion[], checks };
}

export async function deleteExam(form: FormData) {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const id = String(form.get("id") ?? "");
  if (!uuid.test(id)) redirect(`/workspace/exams?lang=${lang}&status=missing`);
  const { data: exportRows } = await db.from("export_files")
    .select("id,file_path").eq("owner_id", user.id).eq("target_kind", "exam").eq("target_id", id);
  const { data, error } = await db.from("exam_drafts").delete().eq("id", id).eq("owner_id", user.id).select("id").maybeSingle();
  if (error || !data) redirect(`/workspace/exams?lang=${lang}&status=${error ? "error" : "missing"}`);
  if (exportRows && exportRows.length > 0) {
    await db.storage.from("exported_files").remove(exportRows.map(row => row.file_path));
    await db.from("export_files").delete().eq("owner_id", user.id).in("id", exportRows.map(row => row.id));
  }
  revalidatePath("/workspace/exams");
  redirect(`/workspace/exams?lang=${lang}&status=deleted`);
}

export async function requestExamSuggestions(
  _previous: RequestSuggestionState,
  form: FormData,
): Promise<RequestSuggestionState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);

  const draftId = String(form.get("draft_id") ?? "");
  const requestId = String(form.get("request_id") ?? "");
  const outputLanguage = form.get("output_language");
  const provider = String(form.get("provider") ?? "");
  const model = String(form.get("model") ?? "");
  if (
    !uuid.test(draftId) ||
    !uuid.test(requestId) ||
    (outputLanguage !== "vi" && outputLanguage !== "en") ||
    !providers.includes(provider as AIProvider) ||
    !model ||
    model.length > 160
  ) {
    return { error: "invalid", jobId: null };
  }

  const { data: draft, error: draftError } = await db.from("exam_drafts")
    .select("id,title,matrix,questions,version")
    .eq("id", draftId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (draftError) return { error: "save", jobId: null };
  if (!draft) return { error: "missing", jobId: null };

  const typedDraft = draft as ExamDraft;
  const missingCells = findMissingCells(typedDraft.matrix, typedDraft.questions);
  if (missingCells.length === 0) return { error: "no_missing_cells", jobId: null };
  const totalMissing = missingCells.reduce((sum, cell) => sum + cell.missingCount, 0);
  if (totalMissing > MAX_SUGGESTIONS_PER_REQUEST) return { error: "too_many_missing", jobId: null };

  const { data: credential, error: credentialError } = await db.from("ai_credentials")
    .select("provider,model").eq("owner_id", user.id).eq("provider", provider).maybeSingle();
  if (credentialError) return { error: "save", jobId: null };
  if (!credential || credential.model !== model) return { error: "credential", jobId: null };

  const payload: ExamSuggestionPayload = {
    title: typedDraft.title,
    outputLanguage: outputLanguage as ExamOutputLanguage,
    missingCells,
  };

  const { data: job, error } = await db.rpc("enqueue_exam_suggestion_job", {
    p_draft_id: typedDraft.id,
    p_request_id: requestId,
    p_payload: payload,
    p_provider: provider,
    p_model: model,
    p_prompt_version: EXAM_SUGGESTION_PROMPT_VERSION,
    p_output_schema_version: EXAM_SUGGESTION_SCHEMA_VERSION,
  });
  if (error || !job) return { error: suggestionJobError(error?.message ?? ""), jobId: null };

  revalidatePath("/workspace/exams");
  return { error: null, jobId: (job as { id: string }).id };
}

export async function retryExamSuggestions(
  _previous: RetrySuggestionState,
  form: FormData,
): Promise<RetrySuggestionState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);

  const draftId = String(form.get("id") ?? "");
  const jobId = String(form.get("job_id") ?? "");
  if (!uuid.test(draftId) || !uuid.test(jobId)) return { error: "missing", retriedAt: null };

  const { data: job, error: jobError } = await db.from("exam_suggestion_jobs")
    .select("id,draft_id").eq("id", jobId).eq("owner_id", user.id).maybeSingle();
  if (jobError || !job || job.draft_id !== draftId) return { error: "missing", retriedAt: null };

  const { error } = await db.rpc("retry_exam_suggestion_job", { p_job_id: jobId });
  if (error) return { error: retryJobError(error.message), retriedAt: null };

  revalidatePath("/workspace/exams");
  return { error: null, retriedAt: Date.now() };
}

type SubmittedBankItem = {
  suggestion_id: string;
  approved: boolean;
  topic: string;
  kind: Question["kind"];
  difficulty: Question["difficulty"];
  prompt: string;
  options: string[] | null;
  answer_index: number | null;
  grading_guide: string | null;
};

export async function saveApprovedSuggestionsToBank(
  _previous: SaveBankState,
  form: FormData,
): Promise<SaveBankState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);

  const jobId = String(form.get("job_id") ?? "");
  if (!uuid.test(jobId)) return { error: "invalid", savedIds: null, savedCount: 0 };

  let raw: unknown;
  try { raw = JSON.parse(String(form.get("questions") ?? "")); }
  catch { return { error: "invalid", savedIds: null, savedCount: 0 }; }
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_SUGGESTIONS_PER_REQUEST) {
    return { error: "invalid", savedIds: null, savedCount: 0 };
  }

  const { data: jobRow, error: jobError } = await db.from("exam_suggestion_jobs")
    .select("id,status,result,review")
    .eq("id", jobId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (jobError || !jobRow || jobRow.status !== "succeeded" || !Array.isArray(jobRow.result)) {
    return { error: "conflict", savedIds: null, savedCount: 0 };
  }

  const job = jobRow as Pick<ExamSuggestionJob, "id" | "status" | "result" | "review">;
  const originals = new Map<string, ExamSuggestion>((job.result ?? []).map(item => [item.id, item]));
  const discarded = new Set(job.review?.discardedIds ?? []);
  const alreadySaved = job.review?.savedIds ?? {};
  const seen = new Set<string>();
  const validated: Array<SubmittedBankItem> = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return { error: "invalid", savedIds: null, savedCount: 0 };
    }
    const item = entry as Record<string, unknown>;
    if (item.approved !== true || typeof item.suggestion_id !== "string" || !uuid.test(item.suggestion_id)) {
      return { error: "invalid", savedIds: null, savedCount: 0 };
    }
    if (seen.has(item.suggestion_id) || discarded.has(item.suggestion_id) || Object.hasOwn(alreadySaved, item.suggestion_id)) {
      return { error: "invalid", savedIds: null, savedCount: 0 };
    }
    const original = originals.get(item.suggestion_id);
    if (!original) return { error: "invalid", savedIds: null, savedCount: 0 };
    const normalized = normalizeQuestionFields(item);
    if (
      !normalized ||
      normalized.topic.toLocaleLowerCase() !== original.topic.toLocaleLowerCase() ||
      normalized.kind !== original.kind ||
      normalized.difficulty !== original.difficulty
    ) {
      return { error: "invalid", savedIds: null, savedCount: 0 };
    }
    seen.add(item.suggestion_id);
    validated.push({
      suggestion_id: item.suggestion_id,
      approved: true,
      ...normalized,
    });
  }

  const { data: savedMap, error } = await db.rpc("save_approved_exam_suggestions_to_bank", {
    p_job_id: jobId,
    p_questions: validated,
  });
  if (error || !savedMap || typeof savedMap !== "object") {
    return { error: "save", savedIds: null, savedCount: 0 };
  }

  revalidatePath("/workspace/exams");
  revalidatePath("/workspace/questions");
  return {
    error: null,
    savedIds: savedMap as Record<string, string>,
    savedCount: validated.length,
  };
}

export async function discardExamSuggestionAction(
  jobId: string,
  suggestionId: string,
): Promise<{ error: "invalid" | "save" | null; discardedIds?: string[] }> {
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "invalid" };
  if (!uuid.test(jobId) || !uuid.test(suggestionId)) return { error: "invalid" };

  const { data: jobRow, error: jobError } = await db.from("exam_suggestion_jobs")
    .select("id,status,result,review")
    .eq("id", jobId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (jobError || !jobRow || jobRow.status !== "succeeded" || !Array.isArray(jobRow.result)) {
    return { error: "invalid" };
  }
  const job = jobRow as Pick<ExamSuggestionJob, "id" | "status" | "result" | "review">;
  if (!(job.result ?? []).some(item => item.id === suggestionId)) return { error: "invalid" };

  const nextDiscarded = [...new Set([...(job.review?.discardedIds ?? []), suggestionId])];
  const nextApplied = (job.review?.appliedIds ?? []).filter(id => id !== suggestionId);
  const { error } = await db.rpc("update_exam_suggestion_review", {
    p_job_id: jobId,
    p_applied_ids: nextApplied,
    p_discarded_ids: nextDiscarded,
  });
  if (error) return { error: "save" };
  revalidatePath("/workspace/exams");
  return { error: null, discardedIds: nextDiscarded };
}

function examExportError(message: string): ExamExportRequestState["error"] {
  if (message.includes("exam_not_ready")) return "not_ready";
  if (message.includes("version_conflict") || message.includes("request_conflict")) return "conflict";
  if (message.includes("draft_missing")) return "missing";
  return "save";
}

export async function requestExamExport(
  _previous: ExamExportRequestState,
  form: FormData,
): Promise<ExamExportRequestState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);

  const draftId = String(form.get("draft_id") ?? "");
  const draftVersion = Number(form.get("draft_version"));
  const format = form.get("format");
  const outputLanguage = form.get("output_language") === "en" ? "en" : form.get("output_language") === "vi" ? "vi" : lang;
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

  const { data: draft, error: draftError } = await db.from("exam_drafts")
    .select("id,title,matrix,questions,version")
    .eq("id", draftId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (draftError) return { error: "save", jobId: null };
  if (!draft) return { error: "missing", jobId: null };
  const typed = draft as ExamDraft;
  if (typed.version !== draftVersion) return { error: "conflict", jobId: null };
  if (!checkExamExportReadiness(typed.matrix, typed.questions).ready) {
    return { error: "not_ready", jobId: null };
  }

  const { data: job, error } = await db.rpc("enqueue_exam_export", {
    p_draft_id: draftId,
    p_draft_version: draftVersion,
    p_format: format,
    p_request_id: requestId,
    p_language: outputLanguage,
  });
  if (error || !job) return { error: examExportError(error?.message ?? ""), jobId: null };

  revalidatePath("/workspace/exams");
  return { error: null, jobId: (job as { id: string }).id };
}

export async function retryExamExport(
  _previous: ExamExportRetryState,
  form: FormData,
): Promise<ExamExportRetryState> {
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
  if (jobError || !job || job.target_kind !== "exam" || job.target_id !== id) {
    return { error: "missing", retriedAt: null };
  }

  const { error } = await db.rpc("retry_export_job", { p_job_id: jobId });
  if (error) {
    const code = error.message.includes("not_retryable") ? "not_retryable"
      : error.message.includes("draft_missing") || error.message.includes("job_missing") ? "missing" : "save";
    return { error: code, retriedAt: null };
  }

  revalidatePath("/workspace/exams");
  return { error: null, retriedAt: Date.now() };
}

export async function deleteExamExportFile(form: FormData) {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);

  const draftId = String(form.get("draft_id") ?? "");
  const fileId = String(form.get("file_id") ?? "");
  if (!uuid.test(draftId) || !uuid.test(fileId)) {
    redirect(`/workspace/exams?lang=${lang}&status=error`);
  }

  const { data: file, error: fetchError } = await db.from("export_files")
    .select("id,file_path,target_id")
    .eq("id", fileId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (fetchError || !file || file.target_id !== draftId) {
    redirect(`/workspace/exams?id=${draftId}&lang=${lang}&export_status=error#exam-export`);
  }

  const { error: storageError } = await db.storage.from("exported_files").remove([file.file_path]);
  if (storageError) {
    redirect(`/workspace/exams?id=${draftId}&lang=${lang}&export_status=error#exam-export`);
  }

  const { error: deleteError } = await db.from("export_files")
    .delete()
    .eq("id", fileId)
    .eq("owner_id", user.id);
  if (deleteError) {
    redirect(`/workspace/exams?id=${draftId}&lang=${lang}&export_status=error#exam-export`);
  }

  revalidatePath("/workspace/exams");
  redirect(`/workspace/exams?id=${draftId}&lang=${lang}&export_status=deleted#exam-export`);
}
