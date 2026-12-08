import assert from "node:assert/strict";
import { test } from "node:test";
import { openChrome } from "./browser-cdp.mjs";
import { authCookie, startMockApp } from "./next-mock.mjs";

test("question import review, scan guidance and narrow layouts remain usable", {
  skip: !process.env.IMPORT_FIXTURE_TEST && "Set IMPORT_FIXTURE_TEST=1 to run the Next fixture",
}, async () => {
  const user = { id: "12345678-1234-1234-1234-123456789abc", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  const sourceId = "11111111-1111-4111-8111-111111111111";
  const source = { id: sourceId, filename: "questions.pdf", kind: "pdf", status: "ready" };
  let job = { id: "22222222-2222-4222-8222-222222222222", status: "succeeded", error_code: null,
    flags: { hasImages: true, hasFormula: false, scanned: false }, candidates: [
      { id: "1", selected: true, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition",
        prompt: "Choose the answer", options: ["A", "B", "", ""], answer_index: 1, grading_guide: "" },
    ] };
  let saved = false;
  const service = (request, response) => {
    const path = new URL(request.url, "http://127.0.0.1").pathname;
    response.setHeader("Content-Type", "application/json");
    if (path === "/auth/v1/user") return response.end(JSON.stringify(user));
    if (path === "/rest/v1/workspaces") return response.end(JSON.stringify({ language: "vi" }));
    if (path === "/rest/v1/question_sources") return response.end(JSON.stringify([source]));
    if (path === "/rest/v1/question_import_jobs") return response.end(JSON.stringify([job]));
    if (path === "/rest/v1/rpc/confirm_question_import") { saved = true; return response.end("1"); }
    if (path === "/rest/v1/question_bank") return response.end(JSON.stringify([]));
    response.statusCode = 404;
    response.end(JSON.stringify({ message: "Unexpected fixture route" }));
  };
  const fixture = await startMockApp(service);
  let browser;
  try {
    const guest = await fetch(fixture.origin + `/workspace/questions/import?id=${sourceId}&lang=en`, { redirect: "manual" });
    assert.equal(new URL(guest.headers.get("location"), fixture.origin).pathname, "/auth");
    browser = await openChrome(fixture.origin, authCookie(user));
    for (const width of [360, 390, 1280]) {
      await browser.send("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: false });
      await browser.navigate(`/workspace/questions/import?id=${sourceId}&lang=en`);
      await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#candidate-heading')");
      assert.deepEqual(await browser.evaluate(`(() => ({
        language: document.querySelector('main').lang,
        warning: document.body.textContent.includes('images or formulas'),
        candidate: document.querySelector('textarea').value === 'Choose the answer',
        overflow: document.documentElement.scrollWidth > innerWidth }))()`),
        { language: "en", warning: true, candidate: true, overflow: false });
      if (width === 390) {
        await browser.evaluate("document.querySelector('form[aria-labelledby=candidate-heading] input[type=checkbox]').click()");
        await browser.waitFor("document.querySelector('form[aria-labelledby=candidate-heading] button').disabled");
      }
    }
    await browser.navigate(`/workspace/questions/import?id=${sourceId}&lang=en`);
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('form[aria-labelledby=candidate-heading] button')");
    await browser.evaluate("document.querySelector('form[aria-labelledby=candidate-heading] button').click()");
    await browser.waitFor("location.pathname === '/workspace/questions' || location.pathname === '/auth'");
    assert.equal(saved, true, "the import must be committed before navigation");
    assert.equal(await browser.evaluate("location.pathname"), "/workspace/questions",
      "a successful import must keep the teacher signed in");
    job = { ...job, status: "failed", error_code: "scan", flags: null, candidates: null };
    await browser.navigate(`/workspace/questions/import?id=${sourceId}&lang=vi`);
    await browser.waitFor("document.readyState === 'complete' && document.body.textContent.includes('PDF không có lớp văn bản')");
    assert.equal(await browser.evaluate("!!document.querySelector('textarea')"), true);
  } finally { browser?.close(); fixture.close(); }
});
