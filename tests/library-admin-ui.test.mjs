import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { openChrome } from "./browser-cdp.mjs";
import { authCookie, startMockApp } from "./next-mock.mjs";

test("library admin preserves permissions, publication states, and file rules", {
  skip: !process.env.ADMIN_FIXTURE_TEST && "Set ADMIN_FIXTURE_TEST=1 to run the Next fixture",
}, async () => {
  const user = { id: "12345678-1234-1234-1234-123456789abc", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  let admin = false;
  let failSave = false;
  let failUpload = false;
  const uploads = [];
  const items = [
    { id: "resource-one", kind: "resource", language: "vi", title: "Draft lesson", body: "Lesson body", file_name: "Old lesson.pdf", file_path: "old-file", published: false },
    { id: "guide-one", kind: "guide", language: "en", title: "Published guide", body: "Guide body", file_name: null, file_path: null, published: true },
  ];
  const service = async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    response.setHeader("Content-Type", "application/json");
    if (url.pathname === "/auth/v1/user") return response.end(JSON.stringify(user));
    if (url.pathname === "/rest/v1/site_admins") return response.end(JSON.stringify(admin ? { user_id: user.id } : null));
    if (url.pathname.startsWith("/storage/v1/object/publications/")) {
      if (request.method === "POST") {
        for await (const _chunk of request) { /* Consume upload. */ }
        uploads.push(url.pathname);
        if (failUpload) {
          response.statusCode = 500;
          return response.end(JSON.stringify({ statusCode: "500", error: "Upload failed" }));
        }
        return response.end(JSON.stringify({ Key: url.pathname }));
      }
      return response.end("file bytes");
    }
    if (url.pathname !== "/rest/v1/publications") {
      response.statusCode = 404;
      return response.end(JSON.stringify({ message: "Unexpected fixture route" }));
    }
    if (request.method === "GET") {
      const id = url.searchParams.get("id")?.replace(/^eq\./, "");
      const filtered = items.filter(item => (!id || item.id === id) && (url.searchParams.get("published") !== "eq.true" || item.published));
      return response.end(JSON.stringify(id ? filtered[0] ?? null : filtered));
    }
    if (failSave) {
      response.statusCode = 500;
      return response.end(JSON.stringify({ code: "save_failed", message: "Save failed" }));
    }
    let body = "";
    for await (const chunk of request) body += chunk;
    const values = JSON.parse(body);
    if (request.method === "POST") {
      items.unshift({ id: "new-item", ...values });
      response.statusCode = 201;
      return response.end(JSON.stringify(items[0]));
    }
    if (request.method === "PATCH") {
      const id = url.searchParams.get("id")?.replace(/^eq\./, "");
      const item = items.find(entry => entry.id === id);
      if (item) Object.assign(item, values);
      return response.end(JSON.stringify(item ?? null));
    }
    response.statusCode = 404;
    response.end(JSON.stringify({ message: "Unexpected method" }));
  };
  const fixture = await startMockApp(service);
  let browser;
  const cookie = authCookie(user);
  const get = path => fetch(fixture.origin + path, { redirect: "manual", headers: { Cookie: cookie } });
  const submit = async (action, fields, file) => {
    const form = new FormData();
    form.set(action, "");
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    if (file) form.set("file", file);
    const response = await fetch(fixture.origin + "/library/admin?lang=en", { method: "POST", body: form, redirect: "manual", headers: { Cookie: cookie, Origin: fixture.origin } });
    assert.equal(response.status, 303);
    const location = new URL(response.headers.get("location"), fixture.origin);
    return location.pathname + location.search;
  };
  try {
    const denied = await get("/library/admin?lang=en");
    assert.equal(denied.status, 307);
    assert.equal(new URL(denied.headers.get("location"), fixture.origin).pathname, "/library");
    admin = true;
    const editHtml = await (await get("/library/admin?id=resource-one&lang=en&status=saved")).text();
    assert.match(editHtml, /value="Draft lesson"/);
    assert.match(editHtml, /Old lesson\.pdf/);
    assert.match(editHtml, /href="\/library\/admin\?lang=vi"/);
    const saveAction = [...editHtml.matchAll(/name="(\$ACTION_ID_[^"]+)"/g)].at(-1)?.[1];
    assert.ok(saveAction);
    const fields = { id: "resource-one", title: "Draft lesson", kind: "resource", language: "vi", body: "Lesson body" };
    assert.equal(await submit(saveAction, fields), "/library/admin?status=saved");
    assert.equal(items[0].file_path, "old-file");
    assert.equal(items[0].published, false);
    assert.doesNotMatch(await (await get("/library?lang=en")).text(), /Draft lesson/);
    assert.equal(await submit(saveAction, { ...fields, published: "on" }), "/library/admin?status=saved");
    assert.equal(items[0].published, true);
    assert.match(await (await get("/library?lang=en")).text(), /Draft lesson/);
    assert.equal(await submit(saveAction, { ...fields, kind: "guide" }), "/library/admin?status=saved");
    assert.equal(items[0].file_path, null);
    assert.equal(items[0].file_name, null);
    const smallFile = new File(["replacement"], "Replacement.pdf", { type: "application/pdf" });
    assert.equal(await submit(saveAction, { ...fields, kind: "guide" }, smallFile), "/library/admin?status=invalid");
    assert.equal(await submit(saveAction, fields, smallFile), "/library/admin?status=saved");
    assert.equal(items[0].file_name, "Replacement.pdf");
    assert.equal(uploads.length, 1);
    assert.equal(await submit(saveAction, fields), "/library/admin?status=saved");
    assert.equal(items[0].file_name, "Replacement.pdf");
    assert.equal(await submit(saveAction, { ...fields, id: "missing-item" }), "/library/admin?status=missing");
    failUpload = true;
    assert.equal(await submit(saveAction, fields, smallFile), "/library/admin?status=error");
    failUpload = false;
    failSave = true;
    assert.equal(await submit(saveAction, fields), "/library/admin?status=error");
    failSave = false;
    const publishedHtml = await (await get("/library/admin?id=guide-one&lang=en")).text();
    const actions = [...publishedHtml.matchAll(/name="(\$ACTION_ID_[^"]+)"/g)].map(match => match[1]);
    assert.ok(actions.length >= 2);
    assert.equal(await submit(actions[0], { id: "guide-one" }), "/library/admin?status=unpublished");
    assert.equal(items.find(item => item.id === "guide-one").published, false);
    assert.doesNotMatch(await (await get("/library?lang=en")).text(), /Published guide/);
    browser = await openChrome(fixture.origin, cookie);
    await browser.send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 1, mobile: false });
    await browser.navigate("/library/admin?id=resource-one&lang=en#editor-heading");
    await browser.waitFor("document.readyState === 'complete' && document.activeElement?.id === 'editor-heading'");
    assert.match(await browser.evaluate("document.querySelector('section article').textContent"), /Editing.*Draft/);
    assert.match(await browser.evaluate("document.querySelector('form:has(input[name=title])').textContent"), /Current file: Replacement.pdf/);
    await browser.evaluate("document.querySelector('a[href*=" + JSON.stringify("/library/admin?lang=en#editor-heading") + "]').click()");
    await browser.waitFor("!location.search.includes('id=') && document.activeElement?.id === 'editor-heading'");
    assert.equal(await browser.evaluate("document.querySelector('input[name=title]').value"), "");
    const retained = [...items];
    items.length = 0;
    await browser.navigate("/library/admin?lang=en");
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('section')");
    assert.match(await browser.evaluate("document.querySelector('section').textContent"), /No content yet/);
    items.push(...retained);
    await browser.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    for (const width of [320, 375, 1023, 1024, 1280]) {
      await browser.send("Emulation.setDeviceMetricsOverride", { width, height: 812, deviceScaleFactor: width === 320 ? 4 : 1, mobile: false });
      for (const language of ["vi", "en"]) {
        await browser.navigate(`/library/admin?id=resource-one&lang=${language}`);
        await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('form:has(input[name=title])')");
        await delay(100);
        const view = await browser.evaluate(`(() => {
          const list = document.querySelector('section');
          const form = document.querySelector('form:has(input[name=title])');
          const shortcut = document.querySelector('a[href="#editor-heading"]');
          return {
            language: document.querySelector('main').lang,
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
            listFirst: Boolean(list.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING),
            columns: getComputedStyle(list.parentElement).gridTemplateColumns.split(' ').length,
            shortcut: getComputedStyle(shortcut).display !== 'none',
            targets: Array.from(document.querySelectorAll('main a, main button, main input:not([type=hidden]), main select, main textarea'), node => node.disabled || node.getClientRects().length === 0 || (node.type === 'checkbox' ? node.closest('label').getBoundingClientRect().height >= 44 : node.getBoundingClientRect().height >= 44)),
            filenameWrap: document.querySelector('form:has(input[name=title])').scrollWidth <= form.clientWidth,
            motion: getComputedStyle(document.documentElement).getPropertyValue('--motion-quick').trim()
          };
        })()`);
        assert.equal(view.language, language);
        assert.equal(view.overflow, false, `${width}px ${language} must reflow`);
        assert.equal(view.listFirst, true);
        assert.equal(view.columns, width >= 1024 ? 2 : 1);
        assert.equal(view.shortcut, width < 1024);
        assert.ok(view.targets.every(Boolean), `${width}px ${language} target size`);
        assert.equal(view.filenameWrap, true);
        assert.equal(parseFloat(view.motion), 0);
      }
    }
  } finally {
    browser?.close();
    fixture.close();
  }
});
