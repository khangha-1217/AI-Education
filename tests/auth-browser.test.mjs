import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import WebSocket from "next/dist/compiled/ws/index.js";

const origin = process.env.AUTH_UI_TEST_ORIGIN;

test("auth form methods, validation, language, and feedback", { skip: !origin && "Set AUTH_UI_TEST_ORIGIN and start the app for Chrome coverage" }, async () => {
  const chrome = spawn(process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
    "--headless", "--disable-gpu", "--remote-debugging-port=0", "--remote-allow-origins=*",
    `--user-data-dir=${process.cwd()}/node_modules/.cache/auth-test-${Date.now()}`, "about:blank",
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
    const evaluate = async expression => {
      const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      assert.equal(result.exceptionDetails, undefined);
      return result.result.value;
    };
    const waitFor = async expression => {
      for (let i = 0; i < 100; i++) {
        const value = await evaluate(expression);
        if (value) return value;
        await delay(100);
      }
      throw new Error(`Timed out: ${expression}`);
    };
    const key = async (name, code, value) => {
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: name, code, windowsVirtualKeyCode: value, text: name === "Enter" ? "\r" : undefined });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: name, code, windowsVirtualKeyCode: value });
    };
    const click = async selector => {
      const point = await evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      await send("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", clickCount: 1, x: point.x, y: point.y });
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", clickCount: 1, x: point.x, y: point.y });
    };
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: origin + "/auth?lang=vi&status=verify" });
    await waitFor("!!document.querySelector('button[value=google]')");
    assert.deepEqual(await evaluate(`({
      language: document.querySelector('main').lang,
      methods: Array.from(document.querySelectorAll('button[name=method]'), b => [b.value, b.formNoValidate]),
      fields: Array.from(document.querySelectorAll('form input:not([type=hidden])'), i => [i.name, i.type, i.required, Boolean(i.labels?.[0]?.textContent?.trim())]),
      status: document.querySelector('[role=status]')?.textContent?.trim(),
      switchUrl: document.querySelector('a[href*="lang=en"]')?.getAttribute('href')
    })`), {
      language: "vi", methods: [["signin", false], ["signup", false], ["google", true]],
      fields: [["email", "email", true, true], ["password", "password", true, true]],
      status: "Hãy kiểm tra email để xác minh tài khoản.", switchUrl: "/auth?lang=en&status=verify",
    });
    await delay(1200);
    await evaluate("document.querySelector('form').reportValidity()");
    assert.equal(await evaluate("document.querySelector('input[name=email]').validationMessage"), "Vui lòng nhập email.");
    assert.equal(await evaluate("document.querySelector('input[name=password]').validationMessage"), "Vui lòng nhập mật khẩu.");
    await click('a[href*="lang=en"]');
    await waitFor("location.search.includes('lang=en') && !!document.querySelector('[role=status]')");
    assert.equal(await evaluate("document.querySelector('main').lang"), "en");
    assert.equal(await evaluate("document.querySelector('[role=status]').textContent.trim()"), "Check your email to verify your account.");

    await send("Page.navigate", { url: origin + "/auth?lang=en&status=verify" });
    await waitFor("!!document.querySelector('button[value=google]')");
    await delay(500);
    const tabOrder = ["home", "language", "email", "password", "signin", "signup", "google"];
    for (const expected of tabOrder) {
      await key("Tab", "Tab", 9);
      const focus = await evaluate(`(() => {
        const node = document.activeElement;
        return {
          target: node.matches('a[href="/"]') ? 'home' : node.matches('a[href*="lang=vi"]') ? 'language' : node.matches('button') ? node.value : node.name,
          outlined: getComputedStyle(node).outlineStyle !== 'none'
        };
      })()`);
      assert.deepEqual(focus, { target: expected, outlined: true });
    }

    await evaluate(`(() => { window.__methods = []; document.addEventListener('submit', event => { event.preventDefault(); event.stopPropagation(); window.__methods.push(event.submitter.value); }, true); return true; })()`);
    const emailFieldAppearance = await evaluate(`Array.from(document.querySelectorAll('input[name=email], input[name=password]'), input => ({
      invalid: input.matches(':user-invalid'), border: getComputedStyle(input).borderColor, style: getComputedStyle(input).borderStyle
    }))`);
    assert.ok(emailFieldAppearance.every(input => !input.invalid));
    await click('button[value=google]');
    assert.deepEqual(await evaluate("window.__methods"), ["google"]);
    assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('input[name=email], input[name=password]'), input => ({
      invalid: input.matches(':user-invalid'), border: getComputedStyle(input).borderColor, style: getComputedStyle(input).borderStyle
    }))`), emailFieldAppearance, "Google sign-in must not mark empty email/password fields as invalid");
    await evaluate("window.__methods = []");
    assert.equal(await evaluate("document.querySelector('form').checkValidity()"), false);
    assert.equal(await evaluate("document.querySelector('input[name=email]').validationMessage"), "Please enter your email.");
    await click('button[value=signin]');
    await delay(100);
    assert.deepEqual(await evaluate("window.__methods"), []);
    await click('button[value=google]');
    assert.deepEqual(await evaluate("window.__methods"), ["google"]);
    await evaluate("document.querySelector('button[value=google]').focus()");
    await key("Enter", "Enter", 13);
    assert.deepEqual(await evaluate("window.__methods"), ["google", "google"]);
    await evaluate("document.querySelector('input[name=email]').value = 'invalid-email'");
    await evaluate("document.querySelector('input[name=email]').dispatchEvent(new Event('input', { bubbles: true }))");
    assert.equal(await evaluate("document.querySelector('form').checkValidity()"), false);
    assert.equal(await evaluate("document.querySelector('input[name=email]').validationMessage"), "Please enter a valid email address.");
    await evaluate(`(() => { document.querySelector('input[name=email]').value = 'teacher@example.com'; document.querySelector('input[name=password]').value = 'valid-password'; return true; })()`);
    await evaluate("document.querySelectorAll('input[name=email], input[name=password]').forEach(input => input.dispatchEvent(new Event('input', { bubbles: true })))");
    assert.equal(await evaluate("document.querySelector('form').checkValidity()"), true);
    await click('button[value=signup]');
    await evaluate("document.querySelector('button[value=signup]').focus()");
    await key("Enter", "Enter", 13);
    await evaluate("document.querySelector('button[value=signin]').focus()");
    await key("Enter", "Enter", 13);
    assert.deepEqual(await evaluate("window.__methods"), ["google", "google", "signup", "signup", "signin"]);

    await send("Page.navigate", { url: origin + "/auth?lang=en&status=error" });
    await waitFor("!!document.querySelector('[role=status]')");
    assert.equal(await evaluate("document.querySelector('[role=status]').textContent.trim()"), "Sign-in failed. Please try again.");
    assert.equal(await evaluate("document.querySelector('a[href*=\"lang=vi\"]').getAttribute('href')"), "/auth?lang=vi&status=error");

    for (const width of [320, 375, 1280]) {
      await send("Emulation.setDeviceMetricsOverride", { width, height: 812, deviceScaleFactor: 1, mobile: false });
      for (const language of ["vi", "en"]) {
        for (const status of ["verify", "error"]) {
          await send("Page.navigate", { url: `${origin}/auth?lang=${language}&status=${status}` });
          await waitFor(`document.readyState === 'complete' && document.querySelector('main')?.lang === '${language}' &&
            location.search.includes('status=${status}') && document.querySelector('button[value=google]')?.getBoundingClientRect().height >= 44`);
          assert.deepEqual(await evaluate(`({
          language: document.querySelector('main').lang,
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          targets: Array.from(document.querySelectorAll('main a, main button, main input:not([type=hidden])'), element => element.getBoundingClientRect().height >= 44),
          label: Array.from(document.querySelectorAll('main input:not([type=hidden])'), element => Boolean(element.labels?.[0]?.textContent?.trim())),
          feedback: document.querySelector('[role=status]').textContent.trim()
          })`), { language, overflow: false, targets: [true, true, true, true, true, true, true], label: [true, true],
            feedback: status === "verify"
              ? language === "vi" ? "Hãy kiểm tra email để xác minh tài khoản." : "Check your email to verify your account."
              : language === "vi" ? "Đăng nhập chưa thành công. Vui lòng thử lại." : "Sign-in failed. Please try again.",
          });
        }
      }
    }
  } finally {
    socket?.close();
    chrome.kill();
  }
});
