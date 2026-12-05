import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";

export async function startMockApp(service, extraEnv = {}) {
  const mock = createServer(service);
  await new Promise(resolve => mock.listen(0, "127.0.0.1", resolve));
  const allocation = createServer();
  await new Promise(resolve => allocation.listen(0, "127.0.0.1", resolve));
  const port = allocation.address().port;
  await new Promise(resolve => allocation.close(resolve));
  const origin = `http://127.0.0.1:${port}`;
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${mock.address().port}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture-key", NEXT_TELEMETRY_DISABLED: "1", ...extraEnv },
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
    return {
      origin,
      close: () => { app.kill(); mock.closeAllConnections(); mock.close(); },
    };
  } catch (error) {
    app.kill();
    mock.closeAllConnections();
    mock.close();
    throw error;
  }
}

export function authCookie(user) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const jwt = [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: user.id, exp: expires }), "fixture"].join(".");
  return "sb-127-auth-token=base64-" + encode({ access_token: jwt, refresh_token: "fixture", expires_at: expires, expires_in: 3600, token_type: "bearer", user });
}
