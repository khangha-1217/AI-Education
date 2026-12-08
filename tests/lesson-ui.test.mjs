import assert from "node:assert/strict";
import { test } from "node:test";
import { openChrome } from "./browser-cdp.mjs";
import { authCookie, startMockApp } from "./next-mock.mjs";

test("lesson modes, late AI result, language and narrow layouts remain usable", {
  skip: !process.env.LESSON_FIXTURE_TEST && "Set LESSON_FIXTURE_TEST=1 to run the Next fixture",
}, async () => {
  const user = { id: "12345678-1234-1234-1234-123456789abc", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  const draftId = "11111111-1111-4111-8111-111111111111";
  const templates = [
    { code: "outline-v1", mode: "outline", source: "Outline source", version: 1,
      sections: [{ key: "objectives", vi: "Mục tiêu", en: "Objectives" }] },
    { code: "full-thcs-5512-v1", mode: "full", source: "Công văn 5512", version: 1,
      sections: [{ key: "objectives", vi: "Mục tiêu", en: "Objectives" }, { key: "practice", vi: "Luyện tập", en: "Practice" }] },
  ];
  const draft = { id: draftId, mode: "outline", subject: "English", grade: "7", topic: "Grammar", periods: 2,
    objectives: "Recognize tense", output_language: "en", template_code: "outline-v1", template_version: 1,
    sections: [{ key: "objectives", title: "Goals", body: "Teacher edit" }], version: 2 };
  const job = { id: "22222222-2222-4222-8222-222222222222", status: "succeeded", error_code: null,
    result: [{ key: "objectives", title: "AI Goals", body: "AI content" }] };
  const service = (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    response.setHeader("Content-Type", "application/json");
    if (url.pathname === "/auth/v1/user") return response.end(JSON.stringify(user));
    if (url.pathname === "/rest/v1/workspaces") return response.end(JSON.stringify({ language: "vi" }));
    if (url.pathname === "/rest/v1/lesson_templates") return response.end(JSON.stringify(templates));
    if (url.pathname === "/rest/v1/lesson_drafts") return response.end(JSON.stringify([draft]));
    if (url.pathname === "/rest/v1/lesson_jobs") return response.end(JSON.stringify([job]));
    if (url.pathname === "/rest/v1/export_jobs") return response.end(JSON.stringify([]));
    if (url.pathname === "/rest/v1/export_files") return response.end(JSON.stringify([]));
    if (url.pathname === "/rest/v1/ai_credentials") return response.end(JSON.stringify([{ provider: "openai", model: "test-model" }]));
    if (url.pathname === "/rest/v1/ai_quota_limits") return response.end(JSON.stringify({ monthly_limit: 1 }));
    response.statusCode = 404;
    response.end(JSON.stringify({ message: "Unexpected fixture route" }));
  };
  const fixture = await startMockApp(service);
  const cookie = authCookie(user);
  let browser;
  try {
    const guest = await fetch(fixture.origin + "/workspace/lessons?lang=en", { redirect: "manual" });
    assert.equal(new URL(guest.headers.get("location"), fixture.origin).pathname, "/auth");
    browser = await openChrome(fixture.origin, cookie);
    for (const width of [360, 390, 1280]) {
      await browser.send("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: false });
      await browser.navigate(`/workspace/lessons?id=${draftId}&lang=en`);
      await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#lesson-editor')");
      assert.deepEqual(await browser.evaluate(`(() => ({
        language: document.querySelector('main').lang,
        duplicateCreateForm: Boolean(document.querySelector('#lesson-request-heading')),
        newLessonLink: Boolean(document.querySelector('a[href="/workspace/lessons?lang=en"]')),
        teacherText: document.querySelector('#lesson-editor').textContent.includes('Teacher edit') ||
          document.querySelector('#lesson-editor textarea').value === 'Teacher edit',
        lateResult: document.querySelector('#lesson-editor').textContent.includes('AI content'),
        overflow: document.documentElement.scrollWidth > innerWidth }))()`),
        { language: "en", duplicateCreateForm: false, newLessonLink: true,
          teacherText: true, lateResult: true, overflow: false });
      if (width === 390) {
        await browser.evaluate(`(() => { const field = document.querySelector('#lesson-editor textarea');
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, 'My draft');
          field.dispatchEvent(new Event('input', { bubbles: true }));
          document.querySelector('a[href*="lang=vi"]').click(); return true; })()`);
        await browser.waitFor("document.querySelector('main')?.lang === 'vi'");
        assert.equal(await browser.evaluate("document.querySelector('#lesson-editor textarea').value"), "My draft");
      }
    }
    await browser.navigate("/workspace/lessons?lang=en");
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#lesson-request-heading')");
    assert.equal(await browser.evaluate("!!document.querySelector('#lesson-editor')"), false);
    draft.sections = [];
    job.status = "failed";
    job.error_code = "rate_limit";
    job.result = null;
    await browser.navigate(`/workspace/lessons?id=${draftId}&lang=en`);
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#lesson-editor')");
    assert.deepEqual(await browser.evaluate(`(() => ({
      taskError: document.querySelector('[role=alert]')?.textContent.includes('HTTP 429'),
      editorStatus: document.querySelector('#lesson-editor [role=status]')?.textContent.trim(),
      blankEditor: document.querySelector('#lesson-editor textarea')?.value === '' }))()`),
      { taskError: true,
        editorStatus: "This draft exists, but its sections are empty. Write below and save, or retry the AI task above.",
        blankEditor: true });
  } finally { browser?.close(); fixture.close(); }
});
