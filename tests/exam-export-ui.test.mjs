import assert from "node:assert/strict";
import { test } from "node:test";
import { openChrome } from "./browser-cdp.mjs";
import { authCookie, startMockApp } from "./next-mock.mjs";

test("exam verification and two-file export work across matrix mismatch, readiness, downloads, and narrow viewports", {
  skip: !process.env.EXAM_EXPORT_FIXTURE_TEST && "Set EXAM_EXPORT_FIXTURE_TEST=1 to run the Next fixture",
}, async () => {
  const user = { id: "12345678-1234-1234-1234-123456789abc", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  const draftId = "11111111-1111-4111-8111-111111111111";
  const jobId = "22222222-2222-4222-8222-222222222222";
  const examFileId = "33333333-3333-4333-8333-333333333331";
  const keyFileId = "33333333-3333-4333-8333-333333333332";

  const cells = [
    { topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", count: 1, points: 4 },
    { topic: "Writing", kind: "essay", difficulty: "application", count: 1, points: 6 },
  ];
  const q1 = {
    id: "44444444-4444-4444-8444-444444444441",
    bank_id: "44444444-4444-4444-8444-444444444441",
    cell: 0,
    points: 4,
    topic: "Grammar",
    kind: "multiple_choice",
    difficulty: "recognition",
    prompt: "Choose the verb",
    options: ["go", "goes"],
    answer_index: 1,
    grading_guide: null,
  };
  const q2 = {
    id: "44444444-4444-4444-8444-444444444442",
    bank_id: null,
    cell: 1,
    points: 6,
    topic: "Writing",
    kind: "essay",
    difficulty: "application",
    prompt: "Write a paragraph",
    options: null,
    answer_index: null,
    grading_guide: "Check structure",
    source: "ai",
    ai_approved: true,
    suggestion_job_id: "55555555-5555-4555-8555-555555555555",
  };

  let draft = { id: draftId, owner_id: user.id, title: "Midterm Exam", matrix: cells, questions: [q1], version: 1 };
  let exportJob = null;
  let exportFiles = [];

  const service = async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    response.setHeader("Content-Type", "application/json");
    const wantsObject = String(request.headers.accept ?? "").includes("vnd.pgrst.object+json");
    let body = "";
    for await (const chunk of request) body += chunk;
    const input = body ? JSON.parse(body) : null;

    if (url.pathname === "/auth/v1/user") return response.end(JSON.stringify(user));
    if (url.pathname === "/rest/v1/workspaces") return response.end(JSON.stringify({ language: "vi" }));
    if (url.pathname === "/rest/v1/exam_drafts") return response.end(JSON.stringify(wantsObject ? draft : [draft]));
    if (url.pathname === "/rest/v1/question_bank") return response.end(JSON.stringify([q1]));
    if (url.pathname === "/rest/v1/ai_credentials") return response.end(JSON.stringify([]));
    if (url.pathname === "/rest/v1/ai_quota_limits") return response.end(JSON.stringify({ monthly_limit: 5 }));
    if (url.pathname === "/rest/v1/exam_suggestion_jobs") return response.end(JSON.stringify([]));
    if (url.pathname === "/rest/v1/export_jobs") {
      return response.end(JSON.stringify(wantsObject ? exportJob : (exportJob ? [exportJob] : [])));
    }
    if (url.pathname === "/rest/v1/export_files") {
      const idFilter = url.searchParams.get("id");
      if (idFilter?.startsWith("eq.")) {
        const targetId = idFilter.slice(3);
        const match = exportFiles.find(item => item.id === targetId) ?? null;
        return response.end(JSON.stringify(wantsObject ? match : (match ? [match] : [])));
      }
      return response.end(JSON.stringify(wantsObject ? exportFiles[0] ?? null : exportFiles));
    }
    if (url.pathname === "/rest/v1/rpc/enqueue_exam_export") {
      exportJob = { id: jobId, format: input.p_format, target_version: input.p_draft_version, status: "queued", error_code: null };
      return response.end(JSON.stringify(exportJob));
    }
    if (url.pathname.startsWith("/storage/v1/object/sign/exported_files/")) {
      return response.end(JSON.stringify({ signedURL: "/object/sign/exported_files/mock?token=exam-ok" }));
    }
    response.statusCode = 404;
    response.end(JSON.stringify({ message: "Unexpected fixture route" }));
  };

  const fixture = await startMockApp(service);
  const cookie = authCookie(user);
  let browser;
  try {
    browser = await openChrome(fixture.origin, cookie);

    // 1. Incomplete exam shows specific missing cell & disables export.
    await browser.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 900, deviceScaleFactor: 1, mobile: false });
    await browser.navigate(`/workspace/exams?id=${draftId}&lang=en`);
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#exam-export')");
    const mismatchState = await browser.evaluate(`(() => {
      const box = document.querySelector('#exam-export');
      const exportBtn = Array.from(box.querySelectorAll('button')).find(b => b.textContent.includes('Export exam & answer key'));
      return {
        showsCellIssue: box.textContent.includes('Cell 2 (Writing): 0/1 questions'),
        exportDisabled: exportBtn.disabled,
        overflow: document.documentElement.scrollWidth > innerWidth
      };
    })()`);
    assert.deepEqual(mismatchState, { showsCellIssue: true, exportDisabled: true, overflow: false });

    // 2. Complete exam becomes ready across 360, 390, 1280 in VI and EN, and exports two separate files.
    draft = { ...draft, questions: [q1, q2], version: 2 };
    exportJob = { id: jobId, format: "pdf", target_version: 2, status: "succeeded", error_code: null };
    exportFiles = [
      { id: examFileId, role: "document", target_kind: "exam", target_id: draftId, format: "pdf", target_version: 2, filename: "Midterm Exam - exam.pdf", file_path: `${user.id}/${jobId}/document.pdf`, file_size: 4096 },
      { id: keyFileId, role: "answer_key", target_kind: "exam", target_id: draftId, format: "pdf", target_version: 2, filename: "Midterm Exam - answer key.pdf", file_path: `${user.id}/${jobId}/answer-key.pdf`, file_size: 3072 },
    ];

    for (const width of [360, 390, 1280]) {
      for (const lang of ["vi", "en"]) {
        await browser.send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await browser.navigate(`/workspace/exams?id=${draftId}&lang=${lang}`);
        await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#exam-export')");
        const check = await browser.evaluate(`(() => {
          const box = document.querySelector('#exam-export');
          const controls = Array.from(box.querySelectorAll('button, select, a'));
          return {
            lang: document.querySelector('main').lang,
            hasExamDownload: !!box.querySelector('a[href="/workspace/exports/${examFileId}/download"]'),
            hasKeyDownload: !!box.querySelector('a[href="/workspace/exports/${keyFileId}/download"]'),
            targetsOk: controls.every(el => el.getBoundingClientRect().height >= 44),
            overflow: document.documentElement.scrollWidth > innerWidth
          };
        })()`);
        assert.deepEqual(check, {
          lang,
          hasExamDownload: true,
          hasKeyDownload: true,
          targetsOk: true,
          overflow: false,
        });
      }
    }

    // Verify signed downloads for both files.
    for (const fid of [examFileId, keyFileId]) {
      const res = await fetch(`${fixture.origin}/workspace/exports/${fid}/download`, { headers: { Cookie: cookie }, redirect: "manual" });
      assert.equal(res.status, 307);
      assert.match(res.headers.get("location") ?? "", /token=exam-ok/);
    }

    // Verify independent export language selection from Vietnamese UI.
    exportJob = null;
    await browser.navigate(`/workspace/exams?id=${draftId}&lang=vi`);
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#exam-export select[name=\"output_language\"]')");
    await browser.evaluate(`(() => {
      const langSelect = document.querySelector('#exam-export select[name="output_language"]');
      langSelect.value = 'en';
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));
      const btn = Array.from(document.querySelectorAll('#exam-export button')).find(b => b.textContent.includes('Xuất đề và đáp án'));
      btn.click();
      return true;
    })()`);
    await browser.waitFor("Array.from(document.querySelectorAll('#exam-export [role=status]')).some(el => el.textContent.includes('Đang chờ dựng tệp đề và đáp án'))");
    assert.equal(exportJob.status, "queued");
  } finally {
    browser?.close();
    fixture.close();
  }
});
