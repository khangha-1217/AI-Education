import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import WebSocket from "next/dist/compiled/ws/index.js";

const origin = process.env.LANDING_TEST_ORIGIN;

test("landing language, navigation, and keyboard behavior", { skip: !origin && "Set LANDING_TEST_ORIGIN and start the app to run Chrome coverage" }, async () => {
  const chrome = spawn(
    process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
    ["--headless", "--disable-gpu", "--remote-debugging-port=0", "--remote-allow-origins=*", `--user-data-dir=${process.cwd()}/node_modules/.cache/landing-test-${Date.now()}`, "about:blank"],
    { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] },
  );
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
    await new Promise((resolve, reject) => {
      socket.once("open", resolve);
      socket.once("error", reject);
    });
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
    const evaluate = async expression => {
      const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      assert.equal(result.exceptionDetails, undefined);
      return result.result.value;
    };
    await send("Page.enable");

    for (const width of [320, 375, 1280]) {
      await send("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: false });
      await send("Page.navigate", { url: origin + "/" });
      for (let i = 0; i < 100; i++) {
        if (await evaluate("!!document.querySelector('header select') && !!document.querySelector('#tools')")) break;
        await delay(100);
      }
      assert.deepEqual(await evaluate(`({
        lang: document.documentElement.lang,
        selected: document.querySelector('header select').value,
        auth: document.querySelector('a[href^="/auth?"]').getAttribute('href'),
        library: document.querySelector('a[href^="/library?"]').getAttribute('href'),
        anchors: ['top', 'tools'].every(id => !!document.getElementById(id)),
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth
      })`), { lang: "vi", selected: "vi", auth: "/auth?lang=vi", library: "/library?lang=vi", anchors: true, overflow: false });

      await delay(500);
      for (let i = 0; i < 8; i++) {
        if (await evaluate("document.activeElement === document.querySelector('header select')")) break;
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
        await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
      }
      assert.deepEqual(await evaluate(`({
        focused: document.activeElement === document.querySelector('header select'),
        named: Boolean(document.activeElement.labels?.[0]?.textContent?.trim()),
        outlined: getComputedStyle(document.activeElement).outlineStyle !== 'none'
      })`), { focused: true, named: true, outlined: true });
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 });
      let english;
      for (let i = 0; i < 50; i++) {
        english = await evaluate(`({
          lang: document.documentElement.lang,
          auth: document.querySelector('a[href^="/auth?"]').getAttribute('href'),
          library: document.querySelector('a[href^="/library?"]').getAttribute('href'),
          meta: document.querySelector('meta[name="description"]').content,
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth
        })`);
        if (english.lang === "en") break;
        await delay(100);
      }
      assert.deepEqual(english, { lang: "en", auth: "/auth?lang=en", library: "/library?lang=en", meta: "A space to support teachers in preparing lessons and creating assessments with AI.", overflow: false });

      const link = await evaluate(`(() => { const r = document.querySelector('header nav a').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: link.x, y: link.y });
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('header nav a')).color`), await evaluate(`(() => { const probe = document.createElement('span'); probe.style.color = 'var(--nav-active-fg)'; document.body.append(probe); const color = getComputedStyle(probe).color; probe.remove(); return color; })()`));
    }
  } finally {
    socket?.close();
    chrome.kill();
  }
});
