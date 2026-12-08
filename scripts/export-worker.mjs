import { createClient } from "@supabase/supabase-js";
import nextEnv from "@next/env";
import { setTimeout as delay } from "node:timers/promises";
import {
  buildDocxDocument,
  buildPdfDocument,
  examExportToDocuments,
  isLessonExportPayload,
  lessonExportToDocument,
  sanitizeExportFilename,
} from "../lib/document-export.ts";
import { isExamExportPayload } from "../lib/exams.ts";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Worker Supabase configuration is missing");
const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
let stopping = false;
process.on("SIGINT", () => { stopping = true; });
process.on("SIGTERM", () => { stopping = true; });

const MAX_EXPORT_BYTES = 10485760;

async function renderAndUpload(job, role, filename, doc, contentType, uploadedPaths) {
  const bytes = job.format === "pdf"
    ? await buildPdfDocument(doc)
    : await buildDocxDocument(doc);
  if (bytes.length < 1 || bytes.length > MAX_EXPORT_BYTES) {
    throw new Error("temporary");
  }
  const slug = role === "answer_key" ? "answer-key" : "document";
  const filePath = `${job.owner_id}/${job.job_id}/${slug}.${job.format}`;
  const { error: uploadError } = await db.storage
    .from("exported_files")
    .upload(filePath, bytes, { contentType, upsert: true });
  if (uploadError) throw new Error("temporary");
  uploadedPaths.push(filePath);
  return { role, filename, file_path: filePath, file_size: bytes.length };
}

async function processJob(job) {
  let files = null;
  let errorCode = null;
  const uploadedPaths = [];
  const contentType = job.format === "pdf"
    ? "application/pdf"
    : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  try {
    if (job.target_kind === "lesson") {
      if (!isLessonExportPayload(job.payload)) throw new Error("invalid_input");
      const doc = lessonExportToDocument(job.payload);
      const filename = sanitizeExportFilename(job.payload.topic, job.format);
      const file = await renderAndUpload(job, "document", filename, doc, contentType, uploadedPaths);
      files = [file];
    } else if (job.target_kind === "exam") {
      if (!isExamExportPayload(job.payload)) throw new Error("invalid_input");
      const docs = examExportToDocuments(job.payload);
      const examSuffix = job.payload.language === "en" ? "exam" : "de";
      const keySuffix = job.payload.language === "en" ? "answer key" : "dap an";
      const examName = sanitizeExportFilename(`${job.payload.title} - ${examSuffix}`, job.format);
      const keyName = sanitizeExportFilename(`${job.payload.title} - ${keySuffix}`, job.format);
      const examFile = await renderAndUpload(job, "document", examName, docs.exam, contentType, uploadedPaths);
      const keyFile = await renderAndUpload(job, "answer_key", keyName, docs.answerKey, contentType, uploadedPaths);
      files = [examFile, keyFile];
    } else {
      throw new Error("invalid_input");
    }
  } catch (error) {
    const code = error instanceof Error ? error.message : "temporary";
    errorCode = code === "PDF_FONT_MISSING"
      ? "configuration"
      : ["temporary", "configuration", "invalid_input"].includes(code)
        ? code
        : "temporary";
    files = null;
  }

  const { data: finished, error: finishError } = await db.rpc("finish_export_job", {
    p_job_id: job.job_id,
    p_msg_id: job.msg_id,
    p_claim_token: job.claim_token,
    p_files: files,
    p_error_code: errorCode,
  });

  if (finishError || !finished || errorCode) {
    if (uploadedPaths.length > 0 && (!finished || finishError || errorCode)) {
      await db.storage.from("exported_files").remove(uploadedPaths);
    }
    if (finishError) throw new Error("temporary");
  }

  process.stdout.write(JSON.stringify({
    job: job.job_id,
    status: finished ? (errorCode ? "failed" : "succeeded") : "stale",
    error_code: errorCode,
  }) + "\n");
}

while (!stopping) {
  const { data, error } = await db.rpc("claim_export_job");
  if (error) {
    process.stderr.write(JSON.stringify({ status: "claim_failed", error_code: "temporary" }) + "\n");
    await delay(5000);
    continue;
  }
  if (!Array.isArray(data) || data.length === 0) { await delay(1000); continue; }
  for (const job of data) {
    try { await processJob(job); }
    catch {
      process.stderr.write(JSON.stringify({ job: job.job_id, status: "finish_failed", error_code: "temporary" }) + "\n");
    }
  }
}
