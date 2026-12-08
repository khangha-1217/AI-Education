import assert from "node:assert/strict";
import { test } from "node:test";
import { openChrome } from "./browser-cdp.mjs";
import { authCookie, startMockApp } from "./next-mock.mjs";

test("lesson export supports DOCX/PDF requests, retry, signed private downloads, deletion, and narrow layouts", {
  skip: !process.env.LESSON_EXPORT_FIXTURE_TEST && "Set LESSON_EXPORT_FIXTURE_TEST=1 to run the Next fixture",
}, async () => {
  const user = { id: "12345678-1234-1234-1234-123456789abc", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  const draftId = "11111111-1111-4111-8111-111111111111";
  const jobId = "22222222-2222-4222-8222-222222222222";
  const fileId = "33333333-3333-4333-8333-333333333333";
  const templates = [
    {
      code: "full-thcs-5512-v1",
      mode: "full",
      source: "Công văn 5512",
      version: 1,
      sections: [{ key: "objectives", vi: "Mục tiêu", en: "Objectives" }],
    },
  ];
  const draft = {
    id: draftId,
    mode: "full",
    subject: "Ngữ văn",
    grade: "7",
    topic: "Thơ bốn chữ",
    periods: 2,
    objectives: "Hiểu thể thơ",
    output_language: "vi",
    template_code: "full-thcs-5512-v1",
    template_version: 1,
    sections: [{ key: "objectives", title: "Mục tiêu", body: "Nội dung đã chỉnh sửa" }],
    version: 2,
  };
  let currentExportJob = { id: jobId, format: "docx", target_kind: "lesson", target_id: draftId, target_version: 2, status: "succeeded", error_code: null };
  let exportFiles = [{ id: fileId, format: "docx", target_kind: "lesson", target_id: draftId, target_version: 2, filename: "Tho bon chu.docx", file_path: `${user.id}/${jobId}/document.docx`, file_size: 4096 }];
  let allowDownload = true;
  let draftExists = true;

  const service = async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    response.setHeader("Content-Type", "application/json");
    const wantsObject = String(request.headers.accept ?? "").includes("vnd.pgrst.object+json");
    let body = "";
    for await (const chunk of request) body += chunk;
    const input = body ? JSON.parse(body) : null;

    if (url.pathname === "/auth/v1/user") return response.end(JSON.stringify(user));
    if (url.pathname === "/rest/v1/workspaces") return response.end(JSON.stringify({ language: "vi" }));
    if (url.pathname === "/rest/v1/lesson_templates") return response.end(JSON.stringify(templates));
    if (url.pathname === "/rest/v1/lesson_drafts") {
      if (!draftExists) return response.end(JSON.stringify(wantsObject ? null : []));
      return response.end(JSON.stringify(wantsObject ? draft : [draft]));
    }
    if (url.pathname === "/rest/v1/lesson_jobs") return response.end(JSON.stringify([]));
    if (url.pathname === "/rest/v1/ai_credentials") return response.end(JSON.stringify([{ provider: "openai", model: "test-model" }]));
    if (url.pathname === "/rest/v1/ai_quota_limits") return response.end(JSON.stringify({ monthly_limit: 5 }));
    if (url.pathname === "/rest/v1/export_jobs") {
      return response.end(JSON.stringify(wantsObject ? currentExportJob : (currentExportJob ? [currentExportJob] : [])));
    }
    if (url.pathname === "/rest/v1/export_files") {
      if (request.method === "DELETE") {
        exportFiles = [];
        return response.end("[]");
      }
      if (!allowDownload) return response.end(JSON.stringify(wantsObject ? null : []));
      if (wantsObject) return response.end(JSON.stringify(exportFiles[0] ?? null));
      return response.end(JSON.stringify(exportFiles));
    }
    if (url.pathname === "/rest/v1/rpc/enqueue_lesson_export") {
      currentExportJob = { id: jobId, format: input.p_format, target_kind: "lesson", target_id: draftId, target_version: input.p_draft_version, status: "queued", error_code: null };
      return response.end(JSON.stringify(currentExportJob));
    }
    if (url.pathname === "/rest/v1/rpc/retry_export_job") {
      currentExportJob = { ...currentExportJob, status: "queued", error_code: null };
      return response.end(JSON.stringify(currentExportJob));
    }
    if (url.pathname.startsWith("/storage/v1/object/sign/exported_files/")) {
      return response.end(JSON.stringify({ signedURL: "/object/sign/exported_files/mock?token=signed-ok" }));
    }
    if (url.pathname === "/storage/v1/object/exported_files") {
      return response.end(JSON.stringify([{ name: "deleted" }]));
    }
    response.statusCode = 404;
    response.end(JSON.stringify({ message: "Unexpected fixture route" }));
  };

  const fixture = await startMockApp(service);
  const cookie = authCookie(user);
  let browser;
  try {
    // Download route checks authentication and owner access.
    const guest = await fetch(`${fixture.origin}/workspace/exports/${fileId}/download`, { redirect: "manual" });
    assert.equal(guest.status, 401);

    allowDownload = false;
    const forbidden = await fetch(`${fixture.origin}/workspace/exports/${fileId}/download`, { headers: { Cookie: cookie }, redirect: "manual" });
    assert.equal(forbidden.status, 404);

    allowDownload = true;
    draftExists = false;
    const deletedDraftDownload = await fetch(`${fixture.origin}/workspace/exports/${fileId}/download`, { headers: { Cookie: cookie }, redirect: "manual" });
    assert.equal(deletedDraftDownload.status, 404);

    draftExists = true;
    const download = await fetch(`${fixture.origin}/workspace/exports/${fileId}/download`, { headers: { Cookie: cookie }, redirect: "manual" });
    assert.equal(download.status, 307);
    assert.match(download.headers.get("location") ?? "", /token=signed-ok/);
    assert.equal(download.headers.get("cache-control"), "no-store");

    browser = await openChrome(fixture.origin, cookie);
    for (const width of [360, 390, 1280]) {
      for (const lang of ["vi", "en"]) {
        await browser.send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await browser.navigate(`/workspace/lessons?id=${draftId}&lang=${lang}`);
        await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#lesson-export')");
        const check = await browser.evaluate(`(() => {
          const section = document.querySelector('#lesson-export');
          const controls = Array.from(section.querySelectorAll('button, select, a'));
          return {
            language: document.querySelector('main').lang,
            hasDownload: !!section.querySelector('a[href="/workspace/exports/${fileId}/download"]'),
            targetsOk: controls.every(el => el.getBoundingClientRect().height >= 44),
            overflow: document.documentElement.scrollWidth > innerWidth
          };
        })()`);
        assert.deepEqual(check, { language: lang, hasDownload: true, targetsOk: true, overflow: false });
      }
    }

    // Request PDF export.
    await browser.evaluate(`(() => {
      const select = document.querySelector('#lesson-export select[name="format"]');
      select.value = 'pdf';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      const btn = document.querySelector('#lesson-export button');
      btn.click();
      return true;
    })()`);
    await browser.waitFor("Array.from(document.querySelectorAll('#lesson-export [role=status]')).some(el => el.textContent.includes('Waiting to build file'))");
    assert.equal(currentExportJob.format, "pdf");

    // Failed export allows retry while keeping saved draft intact.
    currentExportJob = { ...currentExportJob, status: "failed", error_code: "temporary" };
    await browser.navigate(`/workspace/lessons?id=${draftId}&lang=en`);
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#lesson-export [role=alert]')");
    await browser.evaluate(`(() => {
      const retryBtn = Array.from(document.querySelectorAll('#lesson-export button')).find(b => b.textContent.includes('Retry export'));
      retryBtn.click();
      return true;
    })()`);
    await browser.waitFor("Array.from(document.querySelectorAll('#lesson-export [role=status]')).some(el => el.textContent.includes('Waiting to build file'))");
    assert.equal(currentExportJob.status, "queued");

    // Delete exported file and confirm removal.
    currentExportJob = { ...currentExportJob, status: "succeeded", error_code: null };
    await browser.navigate(`/workspace/lessons?id=${draftId}&lang=en`);
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('#lesson-export a[href*=\"/download\"]')");
    await browser.evaluate(`(() => {
      const delBtn = Array.from(document.querySelectorAll('#lesson-export button')).find(b => b.textContent.includes('Delete file'));
      delBtn.click();
      return true;
    })()`);
    await browser.waitFor("Array.from(document.querySelectorAll('#lesson-export [role=status]')).some(el => el.textContent.includes('Exported file deleted'))");
    assert.equal(exportFiles.length, 0);
  } finally {
    browser?.close();
    fixture.close();
  }
});
