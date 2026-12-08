import assert from "node:assert/strict";
import { test } from "node:test";
import { openChrome } from "./browser-cdp.mjs";
import { authCookie, startMockApp } from "./next-mock.mjs";

test("exam editor keeps language, displays missing cells and fits narrow screens", {
  skip: !process.env.EXAM_FIXTURE_TEST && "Set EXAM_FIXTURE_TEST=1 to run the Next fixture",
}, async () => {
  const user = { id: "12345678-1234-1234-1234-123456789abc", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  const draftId = "11111111-1111-4111-8111-111111111111";
  const questionId = "22222222-2222-4222-8222-222222222222";
  const cell = { topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", count: 2, points: 4 };
  const question = { id: questionId, bank_id: questionId, cell: 0, points: 2, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "Choose a word", options: ["A", "B"], answer_index: 0, grading_guide: null };
  let draft = { id: draftId, owner_id: user.id, title: "Grammar test", matrix: [cell], questions: [question], version: 1 };
  const service = async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    response.setHeader("Content-Type", "application/json");
    if (url.pathname === "/auth/v1/user") return response.end(JSON.stringify(user));
    if (url.pathname === "/rest/v1/workspaces") return response.end(JSON.stringify({ language: "vi" }));
    if (url.pathname === "/rest/v1/exam_drafts") return response.end(JSON.stringify(url.searchParams.has("id") ? draft : [draft]));
    if (url.pathname === "/rest/v1/question_bank") return response.end(JSON.stringify([{ ...question, id: questionId }]));
    if (url.pathname === "/rest/v1/ai_credentials") return response.end(JSON.stringify([]));
    if (url.pathname === "/rest/v1/ai_quota_limits") return response.end(JSON.stringify({ monthly_limit: 1 }));
    if (url.pathname === "/rest/v1/exam_suggestion_jobs") return response.end(JSON.stringify([]));
    if (url.pathname === "/rest/v1/export_jobs") return response.end(JSON.stringify([]));
    if (url.pathname === "/rest/v1/export_files") return response.end(JSON.stringify([]));
    if (url.pathname === "/rest/v1/rpc/save_exam_draft") {
      let body = "";
      for await (const chunk of request) body += chunk;
      const input = JSON.parse(body);
      if (input.p_version !== draft.version) return response.end("null");
      draft = { ...draft, title: input.p_title, matrix: input.p_matrix, questions: input.p_questions, version: draft.version + 1 };
      return response.end(JSON.stringify(draft));
    }
    response.statusCode = 404;
    response.end(JSON.stringify({ message: "Unexpected fixture route" }));
  };
  const fixture = await startMockApp(service);
  const cookie = authCookie(user);
  let browser;
  try {
    const guest = await fetch(fixture.origin + "/workspace/exams?lang=en", { redirect: "manual" });
    assert.equal(guest.status, 307);
    assert.equal(new URL(guest.headers.get("location"), fixture.origin).pathname, "/auth");
    const response = await fetch(fixture.origin + `/workspace/exams?id=${draftId}&lang=en`, { headers: { Cookie: cookie } });
    assert.equal(response.status, 200);
    assert.match(await response.text(), /Grammar test/);
    browser = await openChrome(fixture.origin, cookie);
    for (const width of [360, 390, 1280]) {
      await browser.send("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: false });
      await browser.navigate(`/workspace/exams?id=${draftId}&lang=en`);
      await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#exam-editor')");
      const result = await browser.evaluate(`(() => ({ title: document.querySelector('input[name=title]').value,
        missing: document.querySelector('#exam-editor').textContent.includes('1/2 questions'),
        language: document.querySelector('main').lang,
        overflow: document.documentElement.scrollWidth > innerWidth }))()`);
      assert.deepEqual(result, { title: width === 1280 ? "Unsaved title" : "Grammar test", missing: true, language: "en", overflow: false });
      if (width === 390) {
        await browser.evaluate(`(() => { const field = document.querySelector('input[name=title]');
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, 'Unsaved title');
          field.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
        await browser.evaluate(`document.querySelector('a[href*="lang=vi"]').click()`);
        await browser.waitFor("document.querySelector('main')?.lang === 'vi'");
        assert.equal(await browser.evaluate("document.querySelector('input[name=title]').value"), "Unsaved title");
        await browser.waitFor("document.querySelector('#exam-editor [role=status]')?.textContent.includes('Đã lưu')");
        assert.equal(draft.title, "Unsaved title");
        assert.equal(draft.version, 2);
        draft.version = 3;
        await browser.evaluate(`(() => { const field = document.querySelector('input[name=title]');
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, 'Local edit');
          field.dispatchEvent(new Event('input', { bubbles: true }));
          document.querySelector('#exam-editor > button:last-child').click(); return true; })()`);
        await browser.waitFor("document.querySelector('#exam-editor [role=alert]')?.textContent.includes('thay đổi ở nơi khác')");
        assert.equal(await browser.evaluate("document.querySelector('input[name=title]').value"), "Local edit");
        assert.equal(draft.title, "Unsaved title");
      }
    }
  } finally { browser?.close(); fixture.close(); }
});
