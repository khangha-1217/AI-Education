import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { openChrome } from "./browser-cdp.mjs";
import { authCookie, startMockApp } from "./next-mock.mjs";

test("question bank preserves selection, types, drafts, and outcomes", {
  skip: !process.env.QUESTION_FIXTURE_TEST && "Set QUESTION_FIXTURE_TEST=1 to run the Next fixture",
}, async () => {
  const user = { id: "12345678-1234-1234-1234-123456789abc", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  const firstId = "11111111-1111-4111-8111-111111111111";
  const secondId = "22222222-2222-4222-8222-222222222222";
  let profile = { language: "vi" };
  let failSave = true;
  let deleteMode = "success";
  const questions = [
    { id: firstId, topic: "Fractions", kind: "multiple_choice", difficulty: "recognition", prompt: "What is one half?", options: ["0.5", "2", "", ""], answer_index: 0, grading_guide: null },
    { id: secondId, topic: "Geometry", kind: "essay", difficulty: "application", prompt: "Explain a triangle", options: null, answer_index: null, grading_guide: "Use clear steps" },
  ];
  const service = async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    response.setHeader("Content-Type", "application/json");
    if (url.pathname === "/auth/v1/user") return response.end(JSON.stringify(user));
    if (url.pathname === "/rest/v1/workspaces") return response.end(JSON.stringify(profile));
    if (url.pathname !== "/rest/v1/question_bank") {
      response.statusCode = 404;
      return response.end(JSON.stringify({ message: "Unexpected fixture route" }));
    }
    if (request.method === "GET") return response.end(JSON.stringify(questions));
    if (request.method === "POST") {
      let body = "";
      for await (const chunk of request) body += chunk;
      await delay(700);
      if (failSave) {
        response.statusCode = 500;
        return response.end(JSON.stringify({ code: "save_failed", message: "Save failed" }));
      }
      const question = { ...JSON.parse(body), id: "33333333-3333-4333-8333-333333333333" };
      questions.unshift(question);
      return response.end(JSON.stringify(question));
    }
    if (request.method === "PATCH") {
      let body = "";
      for await (const chunk of request) body += chunk;
      const id = url.searchParams.get("id")?.replace(/^eq\./, "");
      const question = questions.find(entry => entry.id === id);
      if (!question) return response.end("null");
      Object.assign(question, JSON.parse(body));
      return response.end(JSON.stringify({ id }));
    }
    if (request.method === "DELETE") {
      if (deleteMode === "error") {
        response.statusCode = 500;
        return response.end(JSON.stringify({ code: "delete_failed", message: "Delete failed" }));
      }
      if (deleteMode === "missing") return response.end("null");
      const id = url.searchParams.get("id")?.replace(/^eq\./, "");
      const index = questions.findIndex(question => question.id === id);
      const removed = index >= 0 ? questions.splice(index, 1)[0] : null;
      return response.end(JSON.stringify(removed ? { id: removed.id } : null));
    }
    response.statusCode = 404;
    response.end(JSON.stringify({ message: "Unexpected method" }));
  };
  const fixture = await startMockApp(service);
  const cookie = authCookie(user);
  const get = (path, authenticated = true) => fetch(fixture.origin + path, { redirect: "manual", headers: authenticated ? { Cookie: cookie } : {} });
  let browser;
  try {
    const guest = await get("/workspace/questions?lang=en", false);
    assert.equal(guest.status, 307);
    assert.equal(new URL(guest.headers.get("location"), fixture.origin).pathname + new URL(guest.headers.get("location"), fixture.origin).search, "/auth?lang=en");
    profile = null;
    const noProfile = await get("/workspace/questions?lang=vi");
    assert.equal(new URL(noProfile.headers.get("location"), fixture.origin).pathname, "/workspace");
    profile = { language: "vi" };
    const editing = await (await get(`/workspace/questions?id=${firstId}&lang=en`)).text();
    assert.match(editing, /value="Fractions"/);
    assert.match(editing, new RegExp(`href="/workspace/questions\\?lang=vi&amp;id=${firstId}"`));
    assert.match(editing, /What is one half\?/);
    assert.match(await (await get("/workspace/questions?id=missing&lang=en")).text(), /Question not found/);
    browser = await openChrome(fixture.origin, cookie);
    await browser.navigate(`/workspace/questions?id=${firstId}&lang=en`);
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('select[name=kind]')");
    await delay(900);
    assert.deepEqual(await browser.evaluate(`(() => {
      const form = document.querySelector('form:has(select[name=kind])');
      const groups = form.querySelectorAll('fieldset');
      return { kind: form.querySelector('select[name=kind]').value, id: form.querySelector('input[name=id]').value,
        inactive: [groups[0].hidden, groups[0].disabled, groups[1].hidden, groups[1].disabled] };
    })()`), { kind: "multiple_choice", id: firstId, inactive: [false, false, true, true] });
    await browser.evaluate(`(() => { const select = document.querySelector('select[name=kind]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'essay'); select.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await browser.waitFor("document.querySelector('form:has(select[name=kind]) fieldset:first-of-type').disabled");
    assert.deepEqual(await browser.evaluate(`(() => {
      const form = document.querySelector('form:has(select[name=kind])');
      const groups = form.querySelectorAll('fieldset');
      return { inactive: [groups[0].hidden, groups[0].disabled, groups[1].hidden, groups[1].disabled],
        submitted: [...new FormData(form).keys()].filter(key => key.startsWith('option_') || key === 'answer_index' || key === 'grading_guide') };
    })()`), { inactive: [true, true, false, false], submitted: ["grading_guide"] });
    await browser.send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 1, mobile: false });
    await browser.navigate("/workspace/questions?lang=en");
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('select[name=kind]')");
    await delay(900);
    assert.equal(await browser.evaluate("document.querySelector('form:has(select[name=kind])').checkValidity()"), false);
    assert.equal(await browser.evaluate(`(() => {
      const list = document.querySelector('section');
      const form = document.querySelector('form:has(select[name=kind])');
      return Boolean(list.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING)
        && getComputedStyle(document.querySelector('a[href="#editor-heading"]')).display !== 'none';
    })()`), true);
    await browser.evaluate(`document.querySelector('a[href*="id=${firstId}"]').click()`);
    await browser.waitFor(`location.search.includes('${firstId}') && document.querySelector('input[name=topic]')?.value === 'Fractions' && document.activeElement?.id === 'editor-heading'`);
    assert.match(await browser.evaluate("document.querySelector('section').textContent"), /Editing/);
    await browser.evaluate(`document.querySelector('a[href*="id=${secondId}"]').click()`);
    await browser.waitFor(`location.search.includes('${secondId}') && document.querySelector('input[name=topic]')?.value === 'Geometry' && document.activeElement?.id === 'editor-heading'`);
    await browser.evaluate("document.querySelector('a[href*=" + JSON.stringify("/workspace/questions?lang=en#editor-heading") + "]').click()");
    await browser.waitFor("!location.search.includes('id=') && document.activeElement?.id === 'editor-heading'");
    assert.equal(await browser.evaluate("document.querySelector('form:has(select[name=kind]) h2').textContent.trim()"), "New question");
    await browser.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 812, deviceScaleFactor: 1, mobile: false });
    assert.equal(await browser.evaluate("getComputedStyle(document.querySelector('a[href=\"#editor-heading\"]')).display"), "none");
    await browser.navigate("/workspace/questions?lang=en");
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('select[name=kind]')");
    await delay(900);
    await browser.evaluate(`(() => { const select = document.querySelector('select[name=kind]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'essay'); select.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await browser.waitFor("!document.querySelector('form:has(select[name=kind]) fieldset:last-of-type').disabled");
    for (const [name, text] of [["topic", "Draft topic"], ["prompt", "Draft prompt"], ["grading_guide", "Draft answer"]]) {
      await browser.evaluate(`document.querySelector('[name=${name}]').focus()`);
      await browser.send("Input.insertText", { text });
    }
    await browser.evaluate("document.querySelector('form:has(select[name=kind]) button[type=submit], form:has(select[name=kind]) button:last-child').click()");
    await browser.waitFor("document.querySelector('form:has(select[name=kind]) button:last-child')?.disabled");
    assert.match(await browser.evaluate("document.querySelector('form:has(select[name=kind]) button:last-child').textContent"), /Saving/);
    await browser.waitFor("!!document.querySelector('form:has(select[name=kind]) [role=alert]')");
    assert.deepEqual(await browser.evaluate(`({
      topic: document.querySelector('input[name=topic]').value,
      prompt: document.querySelector('textarea[name=prompt]').value,
      guide: document.querySelector('textarea[name=grading_guide]').value,
      alert: document.querySelector('form:has(select[name=kind]) [role=alert]').textContent.trim()
    })`), { topic: "Draft topic", prompt: "Draft prompt", guide: "Draft answer", alert: "Could not save. Please try again." });
    failSave = false;
    await browser.evaluate("document.querySelector('form:has(select[name=kind]) button:last-child').click()");
    await browser.waitFor("location.search.includes('status=saved') && !!document.querySelector('[role=status]')");
    assert.match(await browser.evaluate("document.querySelector('[role=status]').textContent"), /Question saved/);
    deleteMode = "missing";
    await browser.evaluate(`document.querySelector('section article input[value="${firstId}"]').closest('form').querySelector('button').click()`);
    await browser.waitFor("location.search.includes('status=missing') && !!document.querySelector('[role=alert]')");
    assert.match(await browser.evaluate("document.querySelector('[role=alert]').textContent"), /Could not delete/);
    deleteMode = "error";
    await browser.evaluate(`document.querySelector('section article input[value="${firstId}"]').closest('form').querySelector('button').click()`);
    await browser.waitFor("location.search.includes('status=error') && !!document.querySelector('[role=alert]')");
    deleteMode = "success";
    await browser.evaluate(`document.querySelector('section article input[value="${firstId}"]').closest('form').querySelector('button').click()`);
    await browser.waitFor("location.search.includes('status=deleted') && !!document.querySelector('[role=status]')");
    assert.match(await browser.evaluate("document.querySelector('[role=status]').textContent"), /Question deleted/);
    assert.equal(await browser.evaluate(`!!document.querySelector('section article input[value="${firstId}"]')`), false);
    await browser.navigate(`/workspace/questions?id=${secondId}&lang=en`);
    await browser.waitFor("document.readyState === 'complete' && document.querySelector('input[name=topic]')?.value === 'Geometry'");
    await delay(900);
    await browser.evaluate("(() => { const field = document.querySelector('textarea[name=prompt]'); field.focus(); field.setSelectionRange(field.value.length, field.value.length); return true; })()");
    await browser.send("Input.insertText", { text: " updated" });
    await browser.evaluate("document.querySelector('form:has(select[name=kind]) button:last-child').click()");
    await browser.waitFor("location.search.includes('status=saved') && !!document.querySelector('[role=status]')");
    assert.match(questions.find(entry => entry.id === secondId).prompt, /updated$/);
    const retained = [...questions];
    questions.length = 0;
    await browser.navigate("/workspace/questions?lang=en");
    await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('section')");
    assert.match(await browser.evaluate("document.querySelector('section').textContent"), /No questions yet/);
    questions.push(...retained);
    await browser.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    for (const width of [320, 375, 1023, 1024, 1280]) {
      await browser.send("Emulation.setDeviceMetricsOverride", { width, height: 812, deviceScaleFactor: width === 320 ? 4 : 1, mobile: false });
      for (const language of ["vi", "en"]) {
        await browser.navigate(`/workspace/questions?lang=${language}`);
        await browser.waitFor("document.readyState === 'complete' && !!document.querySelector('form:has(select[name=kind])')");
        const view = await browser.evaluate(`(() => {
          const list = document.querySelector('section');
          const form = document.querySelector('form:has(select[name=kind])');
          const listFirst = Boolean(list.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING);
          const shortcut = document.querySelector('a[href="#editor-heading"]');
          return {
            language: document.querySelector('main').lang,
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
            listFirst,
            columns: getComputedStyle(list.parentElement).gridTemplateColumns.split(' ').length,
            shortcut: getComputedStyle(shortcut).display !== 'none',
            targets: Array.from(document.querySelectorAll('main a, main button, main input:not([type=hidden]), main select, main textarea'), node => node.disabled || node.getClientRects().length === 0 || node.getBoundingClientRect().height >= 44),
            motion: getComputedStyle(document.documentElement).getPropertyValue('--motion-quick').trim()
          };
        })()`);
        assert.equal(view.language, language);
        assert.equal(view.overflow, false, `${width}px ${language} must reflow`);
        assert.equal(view.listFirst, true);
        assert.equal(view.columns, width >= 1024 ? 2 : 1);
        assert.equal(view.shortcut, width < 1024);
        assert.ok(view.targets.every(Boolean));
        assert.equal(parseFloat(view.motion), 0);
      }
    }
  } finally {
    browser?.close();
    fixture.close();
  }
});
