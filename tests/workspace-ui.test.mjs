import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import WebSocket from "next/dist/compiled/ws/index.js";

async function inspectWorkspaceInChrome(origin, cookie, secondCookie, setState) {
  const chrome = spawn(process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
    "--headless", "--disable-gpu", "--remote-debugging-port=0", "--remote-allow-origins=*",
    `--user-data-dir=${process.cwd()}/node_modules/.cache/workspace-test-${Date.now()}`, "about:blank",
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
    await send("Network.enable");
    await send("Network.setCookie", { name: cookie.split("=")[0], value: cookie.split("=").slice(1).join("="), url: origin });
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    for (const width of [320, 375, 1023, 1024, 1280]) {
      await send("Emulation.setDeviceMetricsOverride", { width, height: 812, deviceScaleFactor: width === 320 ? 4 : 1, mobile: false });
      for (const state of ["setup-vi", "setup-en", "ready-en", "ready-vi"]) {
        const setup = state.startsWith("setup");
        const language = state.endsWith("en") ? "en" : "vi";
        setState(setup ? null : { owner_id: "12345678-1234-1234-1234-123456789abc", display_name: "A very long teacher name that should wrap without clipping", language }, false);
        await send("Page.navigate", { url: `${origin}/workspace?lang=${setup ? language : language === "en" ? "vi" : "en"}&status=error` });
        for (let i = 0; i < 100; i++) {
          if (await evaluate(`document.readyState === 'complete' && !!document.querySelector('input[name=name]') && ${setup ? "!document.querySelector('#documents')" : "!!document.querySelector('#documents')"}`)) break;
          await delay(100);
        }
        await evaluate("document.fonts.ready.then(() => true)");
        const view = await evaluate(`(() => {
          const form = document.querySelector('form:has(input[name=name])');
          const documents = document.querySelector('#documents');
          return {
            language: document.querySelector('main').lang,
            title: document.querySelector('h1')?.textContent?.trim(),
            documents: Boolean(documents),
            documentsFirst: !documents || Boolean(documents.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING),
            anchor: !documents || document.querySelector('a[href="#documents"]') !== null,
            emptyDocuments: !documents || documents.textContent.includes(${JSON.stringify(language === "en" ? "No documents yet" : "Chưa có tài liệu")}),
            profileError: Boolean(form.querySelector('[role=alert]')),
            columns: getComputedStyle(form.parentElement.parentElement).gridTemplateColumns.split(' ').length,
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
            targets: Array.from(document.querySelectorAll('main a, main button, main input:not([type=hidden]), main select'), node => node.getBoundingClientRect().height >= 44),
            motion: getComputedStyle(document.documentElement).getPropertyValue('--motion-quick').trim()
          };
        })()`);
        assert.equal(view.language, language);
        assert.equal(view.documents, !setup);
        assert.equal(view.documentsFirst && view.anchor && view.emptyDocuments && view.profileError, true);
        assert.equal(view.columns, !setup && width >= 1024 ? 2 : 1);
        assert.equal(view.overflow, false, `${width}px ${state} must reflow`);
        assert.ok(view.targets.every(Boolean), `${width}px ${state} controls need 44px targets`);
        assert.equal(parseFloat(view.motion), 0);
        assert.equal(view.title, setup ? language === "en" ? "Complete your profile" : "Hoàn thiện hồ sơ" : language === "en" ? "Your workspace" : "Không gian của bạn");
        const focusableCount = await evaluate("document.querySelectorAll('main a, main input:not([type=hidden]), main select, main button').length");
        for (let index = 0; index < focusableCount; index++) {
          await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
          await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
          assert.deepEqual(await evaluate(`({
            order: document.activeElement === document.querySelectorAll('main a, main input:not([type=hidden]), main select, main button')[${index}],
            focus: getComputedStyle(document.activeElement).outlineStyle !== 'none'
          })`), { order: true, focus: true }, `${width}px ${state} focus order at ${index}`);
        }
        if (!setup) {
          await send("Page.navigate", { url: `${origin}/workspace?lang=${language}&status=logout` });
          for (let i = 0; i < 100; i++) {
            if (await evaluate("document.readyState === 'complete' && !!document.querySelector('form:has(input[name=lang][type=hidden]) [role=alert]')")) break;
            await delay(100);
          }
          assert.equal(await evaluate("Boolean(document.querySelector('form:has(input[name=lang][type=hidden]) [role=alert]'))"), true);
        }
      }
    }
    await send("Network.setCookie", { name: secondCookie.split("=")[0], value: secondCookie.split("=").slice(1).join("="), url: origin });
    await send("Page.navigate", { url: `${origin}/workspace?owner_id=12345678-1234-1234-1234-123456789abc&lang=vi` });
    for (let i = 0; i < 100; i++) {
      if (await evaluate("document.readyState === 'complete' && document.querySelector('input[name=name]')?.value === 'Second teacher'")) break;
      await delay(100);
    }
    assert.equal(await evaluate("document.querySelector('input[name=name]')?.value"), "Second teacher");
    await send("Network.deleteCookies", { name: secondCookie.split("=")[0], url: origin });
    await send("Page.navigate", { url: `${origin}/workspace?lang=en` });
    for (let i = 0; i < 100; i++) {
      if (await evaluate("location.pathname === '/auth' && location.search === '?lang=en'")) break;
      await delay(100);
    }
    assert.equal(await evaluate("location.pathname + location.search"), "/auth?lang=en");
  } finally {
    socket?.close();
    chrome.kill();
  }
}

test("workspace preserves setup, owner isolation, language, admin gate, and failure redirects", {
  skip: !process.env.WORKSPACE_FIXTURE_TEST && "Set WORKSPACE_FIXTURE_TEST=1 to run the Next fixture",
}, async () => {
  const user = { id: "12345678-1234-1234-1234-123456789abc", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  const secondUser = { ...user, id: "12345678-1234-1234-1234-123456789abd", app_metadata: { provider: "google", providers: ["google"] } };
  let profile = null;
  let secondProfile = null;
  let admin = false;
  let failSave = false;
  let failLogout = false;
  const mock = createServer(async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    const token = request.headers.authorization?.replace(/^Bearer /i, "");
    const subject = token?.split(".")[1] ? JSON.parse(Buffer.from(token.split(".")[1], "base64url")).sub : user.id;
    const currentUser = subject === secondUser.id ? secondUser : user;
    response.setHeader("Content-Type", "application/json");
    if (url.pathname === "/auth/v1/user") {
      response.end(JSON.stringify(currentUser));
    } else if (url.pathname === "/auth/v1/logout") {
      response.statusCode = failLogout ? 500 : 204;
      response.end(failLogout ? JSON.stringify({ code: "logout_failed", msg: "Failed" }) : "");
    } else if (url.pathname === "/rest/v1/site_admins") {
      response.end(JSON.stringify(admin && currentUser.id === user.id ? { user_id: user.id } : null));
    } else if (url.pathname === "/rest/v1/workspaces" && request.method === "POST") {
      let body = "";
      for await (const chunk of request) body += chunk;
      if (failSave) {
        response.statusCode = 500;
        response.end(JSON.stringify({ code: "save_failed", message: "Failed" }));
      } else {
        const saved = JSON.parse(body);
        if (currentUser.id === secondUser.id) secondProfile = saved;
        else profile = saved;
        response.statusCode = 201;
        response.end(JSON.stringify(saved));
      }
    } else if (url.pathname === "/rest/v1/workspaces") {
      const owner = url.searchParams.get("owner_id")?.replace(/^eq\./, "");
      response.end(JSON.stringify(owner && owner !== currentUser.id ? null : currentUser.id === secondUser.id ? secondProfile : profile));
    } else {
      response.statusCode = 404;
      response.end(JSON.stringify({ message: "Unexpected fixture route" }));
    }
  });
  await new Promise(resolve => mock.listen(0, "127.0.0.1", resolve));
  const allocation = createServer();
  await new Promise(resolve => allocation.listen(0, "127.0.0.1", resolve));
  const port = allocation.address().port;
  await new Promise(resolve => allocation.close(resolve));
  const origin = `http://127.0.0.1:${port}`;
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${mock.address().port}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture-key", NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  app.stdout.on("data", chunk => { log += chunk; });
  app.stderr.on("data", chunk => { log += chunk; });
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const jwt = [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: user.id, exp: expires }), "fixture"].join(".");
  const cookie = "sb-127-auth-token=base64-" + encode({ access_token: jwt, refresh_token: "fixture", expires_at: expires, expires_in: 3600, token_type: "bearer", user });
  const secondJwt = [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: secondUser.id, exp: expires }), "fixture"].join(".");
  const secondCookie = "sb-127-auth-token=base64-" + encode({ access_token: secondJwt, refresh_token: "fixture", expires_at: expires, expires_in: 3600, token_type: "bearer", user: secondUser });
  const get = (url, authenticated = true) => fetch(origin + url, { redirect: "manual", headers: authenticated ? { Cookie: cookie } : {} });
  try {
    let ready = false;
    for (let i = 0; i < 150; i++) {
      try { ready = (await fetch(origin)).ok; } catch { /* Startup. */ }
      if (ready) break;
      await delay(100);
    }
    assert.ok(ready, `Next did not start: ${log}`);
    const guestHome = await (await get("/", false)).text();
    assert.match(guestHome, /href="\/auth\?lang=vi"/);
    const signedInHome = await (await get("/")).text();
    assert.match(signedInHome, /href="\/workspace\?lang=vi"/, "Returning teachers need a direct workspace entry on the home page");
    assert.doesNotMatch(signedInHome, /href="\/auth\?lang=vi"/, "Returning teachers should not be asked to sign in again");
    for (const language of ["vi", "en"]) {
      const guest = await get(`/workspace?lang=${language}`, false);
      assert.equal(guest.status, 307);
      assert.equal(new URL(guest.headers.get("location"), origin).pathname + new URL(guest.headers.get("location"), origin).search, `/auth?lang=${language}`);
    }
    const setup = await (await get("/workspace?lang=en")).text();
    assert.match(setup, /Complete your profile/);
    assert.doesNotMatch(setup, /id="documents"/);
    assert.doesNotMatch(setup, /workspace\/questions\?lang=/);
    const saveAction = setup.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
    assert.ok(saveAction);
    const submit = async (action, fields, submittedCookie = cookie) => {
      const form = new FormData();
      form.set(action, "");
      for (const [key, value] of Object.entries(fields)) form.set(key, value);
      const response = await fetch(origin + "/workspace?lang=en", { method: "POST", body: form, redirect: "manual", headers: { Cookie: submittedCookie, Origin: origin } });
      assert.equal(response.status, 303);
      const location = new URL(response.headers.get("location"), origin);
      return location.pathname + location.search;
    };
    assert.equal(await submit(saveAction, { name: "Teacher", lang: "en" }), "/workspace?lang=en");
    assert.equal(profile.display_name, "Teacher");
    const readyPage = await (await get("/workspace?lang=vi")).text();
    assert.match(readyPage, /lang="en"/);
    assert.match(readyPage, /id="documents"/);
    assert.match(readyPage, /href="\/workspace\/questions\?lang=en"/);
    assert.doesNotMatch(readyPage, /\/library\/admin\?lang=en/);
    admin = true;
    assert.match(await (await get("/workspace?lang=vi")).text(), /href="\/library\/admin\?lang=en"/);
    const action = readyPage.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
    assert.ok(action);
    assert.equal(await submit(action, { name: "Teacher Two", lang: "vi" }), "/workspace?lang=vi");
    assert.equal(profile.display_name, "Teacher Two");
    assert.equal(profile.language, "vi");
    const secondSetup = await (await fetch(origin + `/workspace?owner_id=${user.id}&lang=vi`, { headers: { Cookie: secondCookie } })).text();
    assert.match(secondSetup, /Hoàn thiện hồ sơ/);
    assert.doesNotMatch(secondSetup, /Teacher Two/);
    assert.equal(await submit(saveAction, { name: "Second teacher", lang: "en", owner_id: user.id }, secondCookie), "/workspace?lang=en");
    assert.equal(secondProfile.owner_id, secondUser.id);
    assert.match(await (await fetch(origin + "/workspace?lang=vi", { headers: { Cookie: secondCookie } })).text(), /Second teacher/);
    assert.match(await (await get("/workspace?lang=vi")).text(), /Teacher Two/);
    failSave = true;
    assert.equal(await submit(action, { name: "Retry", lang: "en" }), "/workspace?lang=en&status=error");
    assert.match(await (await get("/workspace?status=error&lang=en")).text(), /Chưa lưu được hồ sơ/);
    failLogout = true;
    const signedIn = await (await get("/workspace?lang=en")).text();
    const actions = [...signedIn.matchAll(/name="(\$ACTION_ID_[^"]+)"/g)].map(match => match[1]);
    assert.ok(actions.length >= 2);
    assert.equal(await submit(actions.at(-1), { lang: "en" }), "/workspace?status=logout&lang=en");
    assert.match(await (await get("/workspace?status=logout&lang=en")).text(), /Chưa đăng xuất được/);
    await inspectWorkspaceInChrome(origin, cookie, secondCookie, (nextProfile, nextAdmin) => { profile = nextProfile; admin = nextAdmin; });
  } finally {
    app.kill();
    mock.closeAllConnections();
    mock.close();
  }
});
