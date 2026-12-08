import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

test("Google start and OAuth callback keep language through success, failure, and cancellation", async () => {
  const exchanges = [];
  const user = { id: "12345678-1234-1234-1234-123456789abc", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  const mock = createServer(async (request, response) => {
    const path = new URL(request.url, "http://127.0.0.1").pathname;
    response.setHeader("Content-Type", "application/json");
    if (path === "/auth/v1/token" || path === "/auth/v1/signup") {
      let body = "";
      for await (const chunk of request) body += chunk;
      const data = JSON.parse(body);
      exchanges.push(data);
      if (path === "/auth/v1/signup") {
        response.end(JSON.stringify({ user, session: null }));
      } else if (data.auth_code === "good" || data.email === "teacher@example.com") {
        response.end(JSON.stringify({ access_token: "fixture-token", refresh_token: "fixture-refresh", token_type: "bearer", expires_in: 3600, user }));
      } else {
        response.statusCode = 400;
        response.end(JSON.stringify({ code: "bad_code", msg: "Invalid code" }));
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
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${mock.address().port}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture-key", NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  app.stdout.on("data", chunk => { log += chunk; });
  app.stderr.on("data", chunk => { log += chunk; });
  try {
    let ready = false;
    for (let i = 0; i < 150; i++) {
      try { ready = (await fetch(origin)).ok; } catch { /* Startup. */ }
      if (ready) break;
      await delay(100);
    }
    assert.ok(ready, `Next did not start: ${log}`);
    const get = (query, cookie) => fetch(`${origin}/auth/callback?${query}`, {
      redirect: "manual", headers: cookie ? { Cookie: cookie } : {},
    });
    const missing = await get("lang=en");
    assert.equal(missing.status, 307);
    assert.equal(new URL(missing.headers.get("location")).pathname + new URL(missing.headers.get("location")).search, "/auth?status=error&lang=en");
    const cancelled = await get("error=access_denied&lang=en");
    assert.equal(cancelled.status, 307);
    assert.equal(new URL(cancelled.headers.get("location")).pathname + new URL(cancelled.headers.get("location")).search, "/auth?status=error&lang=en");
    const verifier = "sb-127-auth-token-code-verifier=" + encodeURIComponent(JSON.stringify("fixture-verifier"));
    const failure = await get("code=bad&lang=vi", verifier);
    assert.equal(failure.status, 307);
    assert.equal(new URL(failure.headers.get("location")).pathname + new URL(failure.headers.get("location")).search, "/auth?status=error&lang=vi");
    const success = await get("code=good&lang=en", verifier);
    assert.equal(success.status, 307);
    assert.equal(new URL(success.headers.get("location")).pathname + new URL(success.headers.get("location")).search, "/workspace?lang=en", JSON.stringify(exchanges));
    assert.deepEqual(exchanges.map(exchange => exchange.auth_code), ["bad", "good"]);

    const page = await fetch(`${origin}/auth?lang=en`);
    const action = (await page.text()).match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
    assert.ok(action, "Auth form exposes its Server Action");
    const googleForm = new FormData();
    googleForm.set(action, "");
    googleForm.set("method", "google");
    googleForm.set("lang", "vi");
    const googleStart = await fetch(`${origin}/auth?lang=vi`, { method: "POST", body: googleForm, redirect: "manual", headers: { Origin: origin } });
    assert.equal(googleStart.status, 303);
    const authorize = new URL(googleStart.headers.get("location"));
    assert.equal(authorize.pathname, "/auth/v1/authorize");
    assert.equal(authorize.searchParams.get("provider"), "google");
    assert.equal(new URL(authorize.searchParams.get("redirect_to")).pathname + new URL(authorize.searchParams.get("redirect_to")).search, "/auth/callback?lang=vi");
    assert.ok(authorize.searchParams.get("code_challenge"));
    const errorPage = await fetch(`${origin}/auth?lang=en&status=error`);
    assert.match(await errorPage.text(), /Sign-in failed\. Please try again\./);
    const vietnameseErrorPage = await fetch(`${origin}/auth?lang=vi&status=error`);
    assert.match(await vietnameseErrorPage.text(), /Đăng nhập chưa thành công\. Vui lòng thử lại\./);
    const submit = async (method, email) => {
      const form = new FormData();
      form.set(action, "");
      form.set("method", method);
      form.set("email", email);
      form.set("password", "valid-password");
      form.set("lang", "en");
      const response = await fetch(`${origin}/auth?lang=en`, { method: "POST", body: form, redirect: "manual", headers: { Origin: origin } });
      assert.equal(response.status, 303);
      const location = new URL(response.headers.get("location"), origin);
      return location.pathname + location.search;
    };
    assert.equal(await submit("signin", "teacher@example.com"), "/workspace?lang=en");
    assert.equal(await submit("signin", "wrong@example.com"), "/auth?lang=en&status=error");
    assert.equal(await submit("signup", "new@example.com"), "/auth?lang=en&status=verify");
  } finally {
    app.kill();
    mock.closeAllConnections();
    mock.close();
  }
});
