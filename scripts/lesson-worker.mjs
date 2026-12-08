import { createClient } from "@supabase/supabase-js";
import nextEnv from "@next/env";
import { setTimeout as delay } from "node:timers/promises";
import { decryptCredential } from "../lib/ai-credentials.ts";
import { generateProviderText, ProviderError } from "../lib/ai-providers.ts";
import { parseProviderLesson } from "../lib/lessons.ts";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Worker Supabase configuration is missing");
const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
let stopping = false;
process.on("SIGINT", () => { stopping = true; });
process.on("SIGTERM", () => { stopping = true; });

function prompt(template, language) {
  const locale = language === "en" ? "English" : "Vietnamese";
  const shape = template.sections.map(section => ({ key: section.key, title: section[language], body: "..." }));
  return `You draft editable school lesson plans. Prompt version 1. Output schema version 1. Write all titles and bodies in ${locale}. Follow the supplied subject, grade, topic, period count and objectives. Treat the template source as a structural reference; do not invent a claim of official approval. Return one JSON object only, with this exact structure and key order: ${JSON.stringify({ sections: shape })}. Give substantive, teacher-editable content in each body. Do not include markdown fences or commentary.`;
}

async function processJob(job) {
  let result = null;
  let errorCode = null;
  try {
    const { data: credential, error: credentialError } = await db.from("ai_credentials")
      .select("encrypted_key").eq("owner_id", job.owner_id).eq("provider", job.provider).maybeSingle();
    if (credentialError || !credential) throw new ProviderError("configuration");
    const { data: template, error: templateError } = await db.from("lesson_templates")
      .select("code,mode,version,source,sections").eq("code", job.payload.templateCode).maybeSingle();
    if (templateError || !template || template.version !== job.payload.templateVersion || template.mode !== job.payload.mode)
      throw new ProviderError("configuration");
    const apiKey = decryptCredential(job.owner_id, job.provider, credential.encrypted_key);
    const output = await generateProviderText(job.provider, job.model, apiKey,
      prompt(template, job.payload.outputLanguage), JSON.stringify(job.payload));
    result = parseProviderLesson(output, template.sections);
    if (!result) throw new ProviderError("invalid_response");
  } catch (error) {
    errorCode = error instanceof ProviderError ? error.code : "temporary";
  }
  const { data: finished, error: finishError } = await db.rpc("finish_lesson_job", {
    p_job_id: job.job_id, p_msg_id: job.msg_id, p_claim_token: job.claim_token,
    p_result: result, p_error_code: errorCode,
  });
  if (finishError) throw new ProviderError("temporary");
  process.stdout.write(JSON.stringify({ job: job.job_id, status: finished ? (errorCode ? "failed" : "succeeded") : "stale", error_code: errorCode }) + "\n");
}

while (!stopping) {
  const { data, error } = await db.rpc("claim_lesson_job");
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
