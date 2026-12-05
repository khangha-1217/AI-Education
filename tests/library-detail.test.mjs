import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import WebSocket from "next/dist/compiled/ws/index.js";

async function inspectDetailInChrome(origin) {
  const chrome = spawn(process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
    "--headless", "--disable-gpu", "--remote-debugging-port=0", "--remote-allow-origins=*",
    `--user-data-dir=${process.cwd()}/node_modules/.cache/library-detail-test-${Date.now()}`, "about:blank",
  ], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
  let startup = "";
  chrome.stderr.on("data", chunk => { startup += chunk; });
  let socket;
  try {
    let address;
    for (let i = 0; i < 100; i++) {
      address = startup.match(/DevTools listening on (ws:\S+)/)?.[1];
      if (address) break;
      await delay(100);
    }
    assert.ok(address, `Chrome did not start: ${startup}`);
    socket = new WebSocket(address, { perMessageDeflate: false });
    await new Promise((resolve, reject) => { socket.once("open", resolve); socket.once("error", reject); });
    let id = 0;
    const pending = new Map();
    socket.on("message", raw => {
      const message = JSON.parse(raw);
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(message.error.message));
      else entry.resolve(message.result);
    });
    const command = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      const current = ++id;
      pending.set(current, { resolve, reject });
      socket.send(JSON.stringify({ id: current, method, params, sessionId }));
    });
    const { targetId } = await command("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await command("Target.attachToTarget", { targetId, flatten: true });
    const send = (method, params = {}) => command(method, params, sessionId);
    const evaluate = async expression => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;
    await send("Page.enable");
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    for (const width of [320, 375, 1280]) {
      await send("Emulation.setDeviceMetricsOverride", { width, height: 812, deviceScaleFactor: width === 320 ? 4 : 1, mobile: false });
      for (const language of ["vi", "en"]) {
        await send("Page.navigate", { url: `${origin}/library/resource?lang=${language}` });
        for (let i = 0; i < 100; i++) {
          if (await evaluate("document.readyState === 'complete' && !!document.querySelector('article h1') && !!document.querySelector('aside[aria-label]')")) break;
          await delay(100);
        }
        await evaluate("document.fonts.ready.then(() => true)");
        const view = await evaluate(`(() => {
          const ad = document.querySelector('aside[aria-label]');
          const probe = document.createElement('span');
          probe.style.color = 'var(--ad-fg)';
          probe.style.backgroundColor = 'var(--ad-bg)';
          document.body.append(probe);
          const result = {
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
            body: getComputedStyle(document.querySelector('article p')).whiteSpace,
            title: document.querySelector('article h1').textContent.trim(),
            links: Array.from(document.querySelectorAll('main a'), node => [node.getAttribute('href'), node.getBoundingClientRect().height >= 44]),
            adText: ad.textContent.trim(),
            colors: [getComputedStyle(ad).color, getComputedStyle(ad).backgroundColor],
            tokens: [getComputedStyle(probe).color, getComputedStyle(probe).backgroundColor],
            motion: getComputedStyle(document.documentElement).getPropertyValue('--motion-quick').trim()
          };
          probe.remove();
          return result;
        })()`);
        assert.equal(view.overflow, false, `${width}px ${language} detail must reflow`);
        assert.equal(view.body, "pre-wrap");
        assert.ok(view.title.startsWith("Long resource title"));
        assert.deepEqual(view.links, [[`/library?lang=${language}`, true], ["/library/resource/download", true]]);
        assert.equal(view.adText, language === "vi" ? "Vị trí quảng cáo thử nghiệm" : "Advertising preview");
        assert.deepEqual(view.colors, view.tokens);
        assert.equal(parseFloat(view.motion), 0);
        const luminance = color => color.match(/\d+/g).slice(0, 3).map(value => Number(value) / 255)
          .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
          .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
        const [fg, bg] = view.colors.map(luminance);
        assert.ok((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05) >= 4.5);
        for (const href of [`/library?lang=${language}`, "/library/resource/download"]) {
          await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
          await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
          assert.deepEqual(await evaluate(`({ href: document.activeElement?.getAttribute('href'), focus: getComputedStyle(document.activeElement).outlineStyle !== 'none' })`), { href, focus: true });
        }
      }
    }
  } finally {
    socket?.close();
    chrome.kill();
  }
}

test("library detail and download preserve public routes and file behavior", {
  skip: !process.env.LIBRARY_DETAIL_FIXTURE_TEST && "Set LIBRARY_DETAIL_FIXTURE_TEST=1 to run the Next fixture",
}, async () => {
  const entries = [
    { id: "resource", kind: "resource", language: "vi", title: "Long resource title with many words for narrow readers", body: "First line\nSecond line with a long summary that should remain readable on a narrow display.", file_path: "files/lesson.pdf", file_name: "Bài học.pdf", published: true },
    { id: "guide", kind: "guide", language: "en", title: "Guide title", body: "Guide body", file_path: null, file_name: null, published: true },
    { id: "draft", kind: "resource", language: "vi", title: "Private draft", body: "Private", file_path: "files/draft.pdf", file_name: "Draft.pdf", published: false },
    { id: "absent-file", kind: "resource", language: "vi", title: "Missing file", body: "Published", file_path: "files/absent.pdf", file_name: "Absent.pdf", published: true },
  ];
  const requests = [];
  const mock = createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    requests.push(url);
    if (url.pathname === "/rest/v1/publications") {
      const id = url.searchParams.get("id")?.replace(/^eq\./, "");
      const item = entries.find(entry => entry.id === id && (url.searchParams.get("published") !== "eq.true" || entry.published) && (url.searchParams.get("kind") !== "eq.resource" || entry.kind === "resource"));
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify(item ?? null));
      return;
    }
    if (url.pathname.startsWith("/storage/v1/object/")) {
      if (url.pathname.endsWith("/files/lesson.pdf")) {
        response.setHeader("Content-Type", "application/pdf");
        response.end("fixture pdf bytes");
      } else {
        response.statusCode = 404;
        response.setHeader("Content-Type", "application/json");
        response.end(JSON.stringify({ message: "File not found" }));
      }
      return;
    }
    response.statusCode = 404;
    response.end(JSON.stringify({ message: "Unexpected fixture route" }));
  });
  await new Promise(resolve => mock.listen(0, "127.0.0.1", resolve));
  const allocation = createServer();
  await new Promise(resolve => allocation.listen(0, "127.0.0.1", resolve));
  const port = allocation.address().port;
  await new Promise(resolve => allocation.close(resolve));
  const origin = `http://127.0.0.1:${port}`;
  let app;
  const start = async enabled => {
    app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
      env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${mock.address().port}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture-key", AD_PREVIEW_ENABLED: String(enabled), NEXT_TELEMETRY_DISABLED: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let log = "";
    app.stdout.on("data", chunk => { log += chunk; });
    app.stderr.on("data", chunk => { log += chunk; });
    for (let i = 0; i < 150; i++) {
      try { if ((await fetch(origin)).ok) return; } catch { /* Startup. */ }
      await delay(100);
    }
    throw new Error(`Next did not start: ${log}`);
  };
  const stop = async () => {
    app.kill();
    for (let i = 0; i < 50; i++) {
      try { await fetch(origin); } catch { return; }
      await delay(100);
    }
    throw new Error("Next did not stop");
  };
  try {
    await start(true);
    const english = await fetch(`${origin}/library/resource?lang=en`);
    assert.equal(english.status, 200);
    const html = await english.text();
    assert.match(html, /href="\/library\?lang=en"/);
    assert.match(html, /First line\nSecond line/);
    assert.match(html, /href="\/library\/resource\/download"/);
    assert.match(html, /aria-label="Advertising preview"/);
    const vietnamese = await (await fetch(`${origin}/library/resource?lang=vi`)).text();
    assert.match(vietnamese, /href="\/library\?lang=vi"/);
    assert.match(vietnamese, /aria-label="Vị trí quảng cáo thử nghiệm"/);
    assert.doesNotMatch(await (await fetch(`${origin}/library/guide?lang=en`)).text(), /href="\/library\/guide\/download"/);
    assert.equal((await fetch(`${origin}/library/draft?lang=en`)).status, 404);
    assert.equal((await fetch(`${origin}/library/missing?lang=en`)).status, 404);
    const file = await fetch(`${origin}/library/resource/download`);
    assert.equal(file.status, 200);
    assert.equal(file.headers.get("content-type"), "application/pdf");
    assert.equal(file.headers.get("content-disposition"), "attachment; filename*=UTF-8''B%C3%A0i%20h%E1%BB%8Dc.pdf");
    assert.equal(await file.text(), "fixture pdf bytes");
    for (const id of ["draft", "guide", "absent-file", "missing"]) {
      assert.equal((await fetch(`${origin}/library/${id}/download`)).status, 404, `${id} must not download`);
    }
    assert.ok(requests.some(url => url.pathname.includes("/storage/v1/object/publications/files/lesson.pdf")));
    await inspectDetailInChrome(origin);
    await stop();
    await start(false);
    assert.doesNotMatch(await (await fetch(`${origin}/library/resource?lang=en`)).text(), /Advertising preview/);
  } finally {
    if (app && !app.killed) app.kill();
    mock.closeAllConnections();
    mock.close();
  }
});
