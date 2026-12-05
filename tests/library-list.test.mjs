import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import WebSocket from "next/dist/compiled/ws/index.js";

async function inspectInChrome(origin, empty = false) {
  const chrome = spawn(process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
    "--headless", "--disable-gpu", "--remote-debugging-port=0", "--remote-allow-origins=*",
    `--user-data-dir=${process.cwd()}/node_modules/.cache/library-test-${Date.now()}`, "about:blank",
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
        await send("Page.navigate", { url: `${origin}/library?lang=${language}` });
        for (let i = 0; i < 100; i++) {
          if (await evaluate(`document.readyState === 'complete' && !!document.querySelector('${empty ? 'main p' : 'article h2 a'}') && !!document.querySelector('aside[aria-label]')`)) break;
          await delay(100);
        }
        await evaluate("document.fonts.ready.then(() => true)");
        if (empty) {
          const result = await evaluate(`({
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
            empty: document.querySelector('main p')?.textContent?.trim(),
            ad: document.querySelector('aside[aria-label]')?.textContent?.trim()
          })`);
          assert.equal(result.overflow, false, `${width}px ${language} empty state must reflow`);
          assert.equal(result.empty, language === "vi" ? "Chưa có nội dung được xuất bản." : "No published content yet.");
          assert.equal(result.ad, language === "vi" ? "Vị trí quảng cáo thử nghiệm" : "Advertising preview");
          continue;
        }
        const result = await evaluate(`(() => {
          const ad = document.querySelector('aside[aria-label]');
          const probe = document.createElement('span');
          probe.style.color = 'var(--ad-fg)';
          probe.style.backgroundColor = 'var(--ad-bg)';
          document.body.append(probe);
          const actual = getComputedStyle(ad);
          const expected = getComputedStyle(probe);
          const snapshot = {
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
            link: document.querySelector('article h2 a').getBoundingClientRect().height >= 44,
            adText: ad.textContent.trim(),
            adColors: [actual.color, actual.backgroundColor],
            tokenColors: [expected.color, expected.backgroundColor],
            reducedMotion: getComputedStyle(document.documentElement).getPropertyValue('--motion-quick').trim(),
            heading: Boolean(document.querySelector('h1') && document.querySelector('article h2')),
            cardName: Boolean(document.querySelector('article h2 a').textContent.trim())
          };
          probe.remove();
          return snapshot;
        })()`);
        assert.equal(result.overflow, false, `${width}px ${language} must reflow`);
        assert.equal(result.link, true, `${width}px ${language} card link needs a 44px target`);
        assert.equal(result.heading && result.cardName, true, "Card link and headings must be named in reading order");
        assert.equal(parseFloat(result.reducedMotion), 0);
        assert.equal(result.adText, language === "vi" ? "Vị trí quảng cáo thử nghiệm" : "Advertising preview");
        assert.deepEqual(result.adColors, result.tokenColors, "Ad preview must use semantic foreground/background tokens");
        const luminance = color => {
          const channels = color.match(/\d+/g).slice(0, 3).map(value => Number(value) / 255);
          return channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
            .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
        };
        const [foreground, background] = result.adColors.map(luminance);
        assert.ok((Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05) >= 4.5, "Ad label text contrast must meet 4.5:1");
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
        await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
        assert.deepEqual(await evaluate(`({
          home: document.activeElement?.getAttribute('href') === '/',
          outline: getComputedStyle(document.activeElement).outlineStyle !== 'none'
        })`), { home: true, outline: true });
      }
    }
    if (!empty) {
      await send("Page.navigate", { url: `${origin}/library/recent?lang=en` });
      for (let i = 0; i < 100; i++) {
        if (await evaluate("document.readyState === 'complete' && !!document.querySelector('article h1') && !!document.querySelector('aside[aria-label]')")) break;
        await delay(100);
      }
      await evaluate("document.fonts.ready.then(() => true)");
      assert.deepEqual(await evaluate(`(() => {
        const probe = document.createElement('span');
        probe.style.color = 'var(--ad-fg)';
        probe.style.backgroundColor = 'var(--ad-bg)';
        document.body.append(probe);
        const ad = getComputedStyle(document.querySelector('aside[aria-label]'));
        const expected = getComputedStyle(probe);
        const same = ad.color === expected.color && ad.backgroundColor === expected.backgroundColor;
        probe.remove();
        return { same, panel: Boolean(document.querySelector('article h1')) };
      })()`), { same: true, panel: true }, "The migrated detail ad and article must render alongside the list migration");
    }
  } finally {
    socket?.close();
    chrome.kill();
  }
}

test("public library list keeps filtering, order, language, empty state, and ad flag", {
  skip: !process.env.LIBRARY_FIXTURE_TEST && "Set LIBRARY_FIXTURE_TEST=1 to run the Next fixture",
}, async () => {
  let items = [
    { id: "recent", kind: "resource", language: "en", title: "Recent resource with a very long descriptive title that needs to wrap cleanly on a narrow screen", body: "Recent summary with a long sentence that should wrap across multiple lines without clipping or pushing the page sideways.", file_name: null, file_path: null, published: true, updated_at: "2026-12-05T02:00:00Z" },
    { id: "older", kind: "guide", language: "vi", title: "Older guide", body: "Older summary", file_name: null, file_path: null, published: true, updated_at: "2026-12-01T02:00:00Z" },
    { id: "draft", kind: "resource", language: "en", title: "Draft content", body: "Private", file_name: null, file_path: null, published: false, updated_at: "2026-12-06T02:00:00Z" },
  ];
  const queries = [];
  const mock = createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    response.setHeader("Content-Type", "application/json");
    if (url.pathname !== "/rest/v1/publications") {
      response.statusCode = 404;
      response.end(JSON.stringify({ message: "Unexpected fixture route" }));
      return;
    }
    queries.push(url);
    const filtered = url.searchParams.get("published") === "eq.true" ? items.filter(item => item.published) : items;
    const ordered = url.searchParams.get("order") === "updated_at.desc" ? [...filtered].sort((a, b) => b.updated_at.localeCompare(a.updated_at)) : filtered;
    const id = url.searchParams.get("id")?.replace(/^eq\./, "");
    response.end(JSON.stringify(id ? ordered.find(item => item.id === id) ?? null : ordered));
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
  const page = async language => {
    const response = await fetch(`${origin}/library?lang=${language}`);
    assert.equal(response.status, 200);
    return response.text();
  };
  try {
    await start(true);
    const english = await page("en");
    assert.ok(english.indexOf("Recent resource") < english.indexOf("Older guide"));
    assert.ok(!english.includes("Draft content"));
    assert.match(english, /href="\/library\/recent\?lang=en"/);
    assert.match(english, /href="\/library\/older\?lang=en"/);
    assert.match(english, /aria-label="Advertising preview"/);
    assert.ok(queries.some(url => url.searchParams.get("published") === "eq.true" && url.searchParams.get("order") === "updated_at.desc"));
    const vietnamese = await page("vi");
    assert.match(vietnamese, /href="\/library\/recent\?lang=vi"/);
    assert.match(vietnamese, /aria-label="Vị trí quảng cáo thử nghiệm"/);
    await inspectInChrome(origin);
    items = [];
    assert.match(await page("en"), /No published content yet\./);
    assert.match(await page("vi"), /Chưa có nội dung được xuất bản\./);
    await inspectInChrome(origin, true);
    await stop();
    await start(false);
    assert.doesNotMatch(await page("en"), /Advertising preview/);
  } finally {
    if (app && !app.killed) app.kill();
    mock.closeAllConnections();
    mock.close();
  }
});
