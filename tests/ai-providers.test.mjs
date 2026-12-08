import assert from "node:assert/strict";
import test from "node:test";
import { generateProviderText, listProviderModels, ProviderError } from "../lib/ai-providers.ts";

function fixture(data, status = 200) {
  return async (url, init) => {
    fixture.last = { url, init };
    return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
  };
}

test("provider catalog uses the teacher key and reports available models", async () => {
  const get = fixture({ data: [{ id: "new-model" }, { id: "old-model" }] });
  assert.deepEqual(await listProviderModels("meta", "teacher-secret", get), ["new-model", "old-model"]);
  assert.equal(fixture.last.url, "https://api.meta.ai/v1/models");
  assert.equal(fixture.last.init.headers.authorization, "Bearer teacher-secret");
  const google = fixture({ models: [{ name: "models/gemini-new", supportedGenerationMethods: ["generateContent"] },
    { name: "models/embedding", supportedGenerationMethods: ["embedContent"] }] });
  assert.deepEqual(await listProviderModels("google", "teacher-secret", google), ["gemini-new"]);
  assert.equal(fixture.last.init.headers["x-goog-api-key"], "teacher-secret");
});

test("text generation extracts each protocol without leaking provider errors", async () => {
  const openai = fixture({ output: [{ type: "message", content: [{ type: "output_text", text: "Outline" }] }] });
  assert.equal(await generateProviderText("openai", "model", "key", "System", "Topic", openai), "Outline");
  assert.equal(fixture.last.url, "https://api.openai.com/v1/responses");
  const anthropic = fixture({ content: [{ type: "text", text: "Lesson" }] });
  assert.equal(await generateProviderText("anthropic", "model", "key", "System", "Topic", anthropic), "Lesson");
  assert.equal(fixture.last.url, "https://api.anthropic.com/v1/messages");
  const meta = fixture({ choices: [{ message: { content: "Plan" } }] });
  assert.equal(await generateProviderText("meta", "model", "key", "System", "Topic", meta), "Plan");
  assert.equal(fixture.last.url, "https://api.meta.ai/v1/chat/completions");
  await assert.rejects(generateProviderText("deepseek", "model", "bad-key", "System", "Topic", fixture({}, 401)),
    error => error instanceof ProviderError && error.code === "authentication" && !error.message.includes("bad-key"));
});

test("self-hosted Llama endpoint is server-configured HTTPS", async () => {
  const previous = process.env.LLAMA_API_BASE_URL;
  try {
    process.env.LLAMA_API_BASE_URL = "http://127.0.0.1:1234/v1";
    await assert.rejects(listProviderModels("llama", "key", fixture({ data: [] })), { code: "configuration" });
    process.env.LLAMA_API_BASE_URL = "https://llama.example/v1";
    assert.deepEqual(await listProviderModels("llama", "key", fixture({ data: [{ id: "llama-latest" }] })), ["llama-latest"]);
    assert.equal(fixture.last.url, "https://llama.example/v1/models");
  } finally {
    if (previous === undefined) delete process.env.LLAMA_API_BASE_URL;
    else process.env.LLAMA_API_BASE_URL = previous;
  }
});
