import assert from "node:assert/strict";
import { test } from "node:test";
import { openChrome } from "./browser-cdp.mjs";
import { authCookie, startMockApp } from "./next-mock.mjs";

test("exam AI suggestions support independent language, late edits, approval/discard, optional bank save, and narrow viewports", {
  skip: !process.env.EXAM_AI_FIXTURE_TEST && "Set EXAM_AI_FIXTURE_TEST=1 to run the Next fixture",
}, async () => {
  const user = { id: "12345678-1234-1234-1234-123456789abc", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  const draftId = "11111111-1111-4111-8111-111111111111";
  const q1Id = "22222222-2222-4222-8222-222222222222";
  const jobId = "33333333-3333-4333-8333-333333333333";
  const sug1Id = "44444444-4444-4444-8444-444444444441";
  const sug2Id = "44444444-4444-4444-8444-444444444442";
  const bankSavedId = "55555555-5555-4555-8555-555555555551";

  const cell = { topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", count: 2, points: 4 };
  const q1 = { id: q1Id, bank_id: q1Id, cell: 0, points: 2, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "Existing question", options: ["A", "B"], answer_index: 0, grading_guide: null };
  let draft = { id: draftId, owner_id: user.id, title: "Grammar test", matrix: [cell], questions: [q1], version: 2 };
  const bank = [{ ...q1, id: q1Id }];
  let currentJob = {
    id: jobId,
    draft_id: draftId,
    draft_version: 1,
    request_id: "66666666-6666-4666-8666-666666666666",
    payload: {
      title: "Grammar test",
      outputLanguage: "en",
      missingCells: [{ cell: 0, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", missingCount: 1, pointsPerQuestion: 2 }],
    },
    provider: "openai",
    model: "gpt-test",
    prompt_version: 1,
    output_schema_version: 1,
    status: "succeeded",
    error_code: null,
    result: [
      { id: sug1Id, cell: 0, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "AI suggestion 1", options: ["am", "is"], answer_index: 1, grading_guide: null, points: 2 },
      { id: sug2Id, cell: 0, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "AI suggestion 2", options: ["do", "does"], answer_index: 0, grading_guide: null, points: 2 },
    ],
    review: { appliedIds: [], discardedIds: [], savedIds: {} },
  };

  const service = async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    response.setHeader("Content-Type", "application/json");
    let body = "";
    for await (const chunk of request) body += chunk;
    const input = body ? JSON.parse(body) : null;

    const wantsObject = String(request.headers.accept ?? "").includes("vnd.pgrst.object+json");
    if (url.pathname === "/auth/v1/user") return response.end(JSON.stringify(user));
    if (url.pathname === "/rest/v1/workspaces") return response.end(JSON.stringify({ language: "vi" }));
    if (url.pathname === "/rest/v1/exam_drafts") return response.end(JSON.stringify(wantsObject ? draft : [draft]));
    if (url.pathname === "/rest/v1/question_bank") return response.end(JSON.stringify(bank));
    if (url.pathname === "/rest/v1/ai_credentials") {
      const cred = { provider: "openai", model: "gpt-test" };
      return response.end(JSON.stringify(wantsObject ? cred : [cred]));
    }
    if (url.pathname === "/rest/v1/ai_quota_limits") return response.end(JSON.stringify({ monthly_limit: 5 }));
    if (url.pathname === "/rest/v1/exam_suggestion_jobs") {
      if (wantsObject) return response.end(JSON.stringify(currentJob));
      return response.end(JSON.stringify(currentJob ? [currentJob] : []));
    }
    if (url.pathname === "/rest/v1/export_jobs") return response.end(JSON.stringify([]));
    if (url.pathname === "/rest/v1/export_files") return response.end(JSON.stringify([]));
    if (url.pathname === "/rest/v1/rpc/update_exam_suggestion_review") {
      currentJob = {
        ...currentJob,
        review: {
          appliedIds: input.p_applied_ids,
          discardedIds: input.p_discarded_ids,
          savedIds: currentJob.review.savedIds,
        },
      };
      return response.end(JSON.stringify(currentJob.review));
    }
    if (url.pathname === "/rest/v1/rpc/save_approved_exam_suggestions_to_bank") {
      assert.equal(input.p_questions.length, 1);
      assert.equal(input.p_questions[0].suggestion_id, sug1Id);
      assert.equal(input.p_questions[0].approved, true);
      bank.push({
        id: bankSavedId,
        topic: input.p_questions[0].topic,
        kind: input.p_questions[0].kind,
        difficulty: input.p_questions[0].difficulty,
        prompt: input.p_questions[0].prompt,
        options: input.p_questions[0].options,
        answer_index: input.p_questions[0].answer_index,
        grading_guide: null,
      });
      currentJob = {
        ...currentJob,
        review: { ...currentJob.review, savedIds: { ...currentJob.review.savedIds, [sug1Id]: bankSavedId } },
      };
      return response.end(JSON.stringify(currentJob.review.savedIds));
    }
    if (url.pathname === "/rest/v1/rpc/save_exam_draft") {
      if (input.p_version !== draft.version) return response.end("null");
      draft = { ...draft, title: input.p_title, matrix: input.p_matrix, questions: input.p_questions, version: draft.version + 1 };
      return response.end(JSON.stringify(draft));
    }
    if (url.pathname === "/rest/v1/rpc/retry_exam_suggestion_job") {
      currentJob = { ...currentJob, status: "queued", error_code: null };
      return response.end(JSON.stringify(currentJob));
    }
    if (url.pathname === "/rest/v1/rpc/enqueue_exam_suggestion_job") {
      assert.equal(input.p_payload.outputLanguage, "en");
      currentJob = {
        ...currentJob,
        status: "queued",
        error_code: null,
        payload: input.p_payload,
        result: null,
      };
      return response.end(JSON.stringify(currentJob));
    }
    response.statusCode = 404;
    response.end(JSON.stringify({ message: "Unexpected fixture route" }));
  };

  const fixture = await startMockApp(service);
  const cookie = authCookie(user);
  let browser;
  try {
    browser = await openChrome(fixture.origin, cookie);
    for (const width of [360, 390, 1280]) {
      await browser.send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
      await browser.navigate(`/workspace/exams?id=${draftId}&lang=vi`);
      await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#exam-ai-suggestions')");
      const check = await browser.evaluate(`(() => ({
        lang: document.querySelector('main').lang,
        hasOutputSelect: !!document.querySelector('#exam-ai-suggestions select[name="output_language"]'),
        canSelectEnOutput: Array.from(document.querySelectorAll('#exam-ai-suggestions select[name="output_language"] option')).some(o => o.value === 'en'),
        lateNotice: document.querySelector('#exam-ai-suggestions').textContent.includes('đến sau khi bạn chỉnh sửa'),
        overflow: document.documentElement.scrollWidth > innerWidth
      }))()`);
      assert.deepEqual(check, {
        lang: "vi",
        hasOutputSelect: true,
        canSelectEnOutput: true,
        lateNotice: true,
        overflow: false,
      });
    }

    // Teacher has unsaved local title edit, discards sug2, edits and approves sug1, saves approved to bank, and adds approved to exam.
    await browser.evaluate(`(() => {
      const titleInput = document.querySelector('#exam-editor input[name="title"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(titleInput, 'Teacher local title');
      titleInput.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);

    // Discard second suggestion
    await browser.evaluate(`(() => {
      const fieldsets = document.querySelectorAll('#exam-ai-suggestions fieldset');
      const discardBtn = Array.from(fieldsets[1].querySelectorAll('button')).find(b => b.textContent.trim() === 'Bỏ');
      discardBtn.click();
      return true;
    })()`);
    await browser.waitFor("document.querySelectorAll('#exam-ai-suggestions fieldset').length === 1");

    // Edit and approve first suggestion
    await browser.evaluate(`(() => {
      const card = document.querySelector('#exam-ai-suggestions fieldset');
      const promptBox = card.querySelector('textarea');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(promptBox, 'Edited AI suggestion 1');
      promptBox.dispatchEvent(new Event('input', { bubbles: true }));
      const approveBtn = Array.from(card.querySelectorAll('button')).find(b => b.textContent.trim() === 'Duyệt');
      approveBtn.click();
      return true;
    })()`);

    // Save approved to bank (optional) and add approved to exam
    await browser.evaluate(`(() => {
      const saveBankBtn = Array.from(document.querySelectorAll('#exam-ai-suggestions button')).find(b => b.textContent.includes('Lưu câu đã duyệt vào ngân hàng'));
      saveBankBtn.click();
      return true;
    })()`);
    await browser.waitFor("document.querySelector('#exam-ai-suggestions').textContent.includes('Đã lưu 1 câu đã duyệt vào ngân hàng câu hỏi')");
    assert.equal(bank.length, 2);
    assert.equal(bank[1].prompt, "Edited AI suggestion 1");

    await browser.evaluate(`(() => {
      const addExamBtn = Array.from(document.querySelectorAll('#exam-ai-suggestions button')).find(b => b.textContent.includes('Đưa câu đã duyệt vào đề'));
      addExamBtn.click();
      return true;
    })()`);
    await browser.waitFor("!!document.querySelector('#exam-editor')?.textContent.includes('2/2 câu') && !!document.querySelector('#exam-editor [role=status]')?.textContent.includes('Đã lưu')");
    assert.equal(draft.title, "Teacher local title");
    assert.equal(draft.questions.length, 2);
    assert.equal(draft.questions[1].prompt, "Edited AI suggestion 1");
    assert.equal(draft.questions[1].source, "ai");
    assert.equal(draft.questions[1].ai_approved, true);
    assert.equal(await browser.evaluate("document.querySelector('#exam-ai-suggestions').textContent.includes('Tất cả các ô trong ma trận đã đủ số câu')"), true);

    // Verify >= 44px touch targets on interactive controls in #exam-ai-suggestions and test failed -> retry preserving unsaved edits.
    draft.questions = [q1];
    draft.version += 1;
    currentJob = { ...currentJob, status: "failed", error_code: "rate_limit", result: null };
    await browser.navigate(`/workspace/exams?id=${draftId}&lang=vi`);
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#exam-ai-suggestions [role=alert]')");
    const targetMetrics = await browser.evaluate(`(() => {
      const els = Array.from(document.querySelectorAll('#exam-ai-suggestions button, #exam-ai-suggestions select, #exam-ai-suggestions a'));
      return els.every(el => el.getBoundingClientRect().height >= 44);
    })()`);
    assert.equal(targetMetrics, true);

    await browser.evaluate(`(() => {
      const titleInput = document.querySelector('#exam-editor input[name="title"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(titleInput, 'Unsaved before retry');
      titleInput.dispatchEvent(new Event('input', { bubbles: true }));
      const retryBtn = Array.from(document.querySelectorAll('#exam-ai-suggestions button')).find(b => b.textContent.includes('Thử lại tác vụ'));
      retryBtn.click();
      return true;
    })()`);
    await browser.waitFor("Array.from(document.querySelectorAll('#exam-ai-suggestions [role=status]')).some(el => el.textContent.includes('Đang chờ xử lý'))");
    assert.equal(await browser.evaluate("document.querySelector('#exam-editor input[name=\"title\"]').value"), "Unsaved before retry");

    // Verify independent English output language request from Vietnamese UI.
    currentJob = null;
    await browser.navigate(`/workspace/exams?id=${draftId}&lang=vi`);
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#exam-ai-suggestions select[name=\"output_language\"]')");
    await browser.evaluate(`(() => {
      const select = document.querySelector('#exam-ai-suggestions select[name="output_language"]');
      select.value = 'en';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      const requestBtn = Array.from(document.querySelectorAll('#exam-ai-suggestions button')).find(b => b.textContent.includes('Yêu cầu AI gợi ý'));
      requestBtn.click();
      return true;
    })()`);
    await browser.waitFor("Array.from(document.querySelectorAll('#exam-ai-suggestions [role=status]')).some(el => el.textContent.includes('Đang chờ xử lý'))");
    assert.equal(currentJob?.payload?.outputLanguage, "en");
  } finally {
    browser?.close();
    fixture.close();
  }
});
