import { createClient } from "@supabase/supabase-js";
import nextEnv from "@next/env";
import { setTimeout as delay } from "node:timers/promises";
import { extractCandidates, extractSource, MAX_IMPORT_BYTES, sourceKind } from "../lib/import-questions.ts";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Worker Supabase configuration is missing");
const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
let stopping = false;
process.on("SIGINT", () => { stopping = true; });
process.on("SIGTERM", () => { stopping = true; });

async function processJob(job) {
  let candidates = null;
  let flags = null;
  let errorCode = null;
  try {
    const { data: source, error: sourceError } = await db.from("question_sources")
      .select("file_path,filename,kind,file_size").eq("id", job.source_id).eq("owner_id", job.owner_id).maybeSingle();
    if (sourceError || !source) throw new Error("source_deleted");
    const { data: file, error: downloadError } = await db.storage.from("question_sources").download(source.file_path);
    if (downloadError || !file) throw new Error("temporary");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length > MAX_IMPORT_BYTES || bytes.length !== source.file_size) throw new Error("size");
    if (sourceKind(source.filename, bytes) !== source.kind) throw new Error("unsupported");
    const extracted = await extractSource(bytes, source.kind);
    flags = { hasImages: extracted.hasImages, hasFormula: extracted.hasFormula, scanned: extracted.scanned };
    if (extracted.scanned) throw new Error("scan");
    candidates = extractCandidates(extracted.text);
    if (candidates.length === 0) throw new Error("no_questions");
  } catch (error) {
    const code = error instanceof Error ? error.message : "processing";
    errorCode = ["source_deleted", "temporary", "size", "unsupported", "scan", "no_questions"].includes(code) ? code : "processing";
  }
  const { data: finished, error } = await db.rpc("finish_question_import", {
    p_job_id: job.job_id, p_msg_id: job.msg_id, p_claim_token: job.claim_token,
    p_candidates: candidates, p_flags: flags, p_error_code: errorCode,
  });
  if (error) throw new Error("temporary");
  process.stdout.write(JSON.stringify({ job: job.job_id, status: finished ? (errorCode ? "failed" : "succeeded") : "stale", error_code: errorCode }) + "\n");
}

while (!stopping) {
  const { data, error } = await db.rpc("claim_question_import");
  if (error) {
    process.stderr.write(JSON.stringify({ status: "claim_failed", error_code: "temporary" }) + "\n");
    await delay(5000);
    continue;
  }
  if (!Array.isArray(data) || data.length === 0) { await delay(1000); continue; }
  for (const job of data) {
    try { await processJob(job); }
    catch { process.stderr.write(JSON.stringify({ job: job.job_id, status: "finish_failed", error_code: "temporary" }) + "\n"); }
  }
}
