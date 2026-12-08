import type { AIProvider } from "./ai-credentials";

type Fetcher = typeof fetch;
type ModelList = { data?: Array<{ id?: string }>; models?: Array<{ name?: string; supportedGenerationMethods?: string[] }> };
export type ProviderErrorCode = "configuration" | "authentication" | "rate_limit" | "temporary" | "invalid_response";

export class ProviderError extends Error {
  readonly code: ProviderErrorCode;
  constructor(code: ProviderErrorCode) { super(code); this.code = code; }
}

function baseUrl(provider: AIProvider): string {
  if (provider === "llama") {
    const configured = process.env.LLAMA_API_BASE_URL;
    if (!configured) throw new ProviderError("configuration");
    let parsed: URL;
    try { parsed = new URL(configured); }
    catch { throw new ProviderError("configuration"); }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash)
      throw new ProviderError("configuration");
    return configured.replace(/\/$/, "");
  }
  return ({
    openai: "https://api.openai.com/v1",
    google: "https://generativelanguage.googleapis.com/v1beta",
    anthropic: "https://api.anthropic.com/v1",
    meta: "https://api.meta.ai/v1",
    xai: "https://api.x.ai/v1",
    deepseek: "https://api.deepseek.com",
  } satisfies Record<Exclude<AIProvider, "llama">, string>)[provider];
}

function headers(provider: AIProvider, apiKey: string): HeadersInit {
  if (!apiKey) throw new ProviderError("configuration");
  if (provider === "anthropic") return {
    "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01",
  };
  if (provider === "google") return { "content-type": "application/json", "x-goog-api-key": apiKey };
  return { "content-type": "application/json", authorization: `Bearer ${apiKey}` };
}

async function request(url: string, init: RequestInit, fetcher: Fetcher): Promise<unknown> {
  let response: Response;
  try { response = await fetcher(url, { ...init, signal: AbortSignal.timeout(90000), cache: "no-store" }); }
  catch { throw new ProviderError("temporary"); }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new ProviderError("authentication");
    if (response.status === 429) throw new ProviderError("rate_limit");
    throw new ProviderError(response.status >= 500 ? "temporary" : "configuration");
  }
  try { return await response.json(); }
  catch { throw new ProviderError("invalid_response"); }
}

export async function listProviderModels(provider: AIProvider, apiKey: string, fetcher: Fetcher = fetch): Promise<string[]> {
  const url = `${baseUrl(provider)}/models`;
  const result = await request(url, { headers: headers(provider, apiKey) }, fetcher) as ModelList;
  const ids = provider === "google"
    ? result.models?.filter(model => model.supportedGenerationMethods?.includes("generateContent"))
      .map(model => model.name?.replace(/^models\//, ""))
    : result.data?.map(model => model.id);
  if (!Array.isArray(ids)) throw new ProviderError("invalid_response");
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 160))];
}

export async function generateProviderText(
  provider: AIProvider, model: string, apiKey: string, instructions: string, input: string,
  fetcher: Fetcher = fetch,
): Promise<string> {
  if (!model || model.length > 160 || !instructions || !input) throw new ProviderError("configuration");
  const root = baseUrl(provider);
  let endpoint: string;
  let body: unknown;
  if (provider === "openai" || provider === "xai") {
    endpoint = `${root}/responses`;
    body = { model, instructions, input };
  } else if (provider === "anthropic") {
    endpoint = `${root}/messages`;
    body = { model, max_tokens: 4096, system: instructions, messages: [{ role: "user", content: input }] };
  } else {
    endpoint = `${provider === "google" ? `${root}/openai` : root}/chat/completions`;
    body = { model, messages: [{ role: "system", content: instructions }, { role: "user", content: input }] };
  }
  const result = await request(endpoint, { method: "POST", headers: provider === "google"
    ? { "content-type": "application/json", authorization: `Bearer ${apiKey}` }
    : headers(provider, apiKey), body: JSON.stringify(body) }, fetcher) as Record<string, unknown>;
  let text: unknown;
  if (provider === "openai" || provider === "xai") {
    text = (result.output as Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }> | undefined)
      ?.filter(item => item.type === "message").flatMap(item => item.content ?? [])
      .filter(item => item.type === "output_text").map(item => item.text ?? "").join("\n");
  } else if (provider === "anthropic") {
    text = (result.content as Array<{ type?: string; text?: string }> | undefined)
      ?.filter(item => item.type === "text").map(item => item.text ?? "").join("\n");
  } else {
    text = (result.choices as Array<{ message?: { content?: string } }> | undefined)?.[0]?.message?.content;
  }
  if (typeof text !== "string" || !text.trim()) throw new ProviderError("invalid_response");
  return text;
}
