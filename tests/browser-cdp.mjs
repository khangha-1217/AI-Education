import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import WebSocket from "next/dist/compiled/ws/index.js";

export async function openChrome(origin, cookie) {
  const chrome = spawn(process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
    "--headless", "--disable-gpu", "--remote-debugging-port=0", "--remote-allow-origins=*",
    `--user-data-dir=${process.cwd()}/node_modules/.cache/ui-cdp-${Date.now()}`, "about:blank",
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
      if (result.exceptionDetails) throw new Error(result.result.description);
      return result.result.value;
    };
    await send("Page.enable");
    if (cookie) {
      await send("Network.enable");
      const equals = cookie.indexOf("=");
      await send("Network.setCookie", { name: cookie.slice(0, equals), value: cookie.slice(equals + 1), url: origin });
    }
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
    return {
      send, evaluate, waitFor, key,
      navigate: url => send("Page.navigate", { url: origin + url }),
      close: () => { socket.close(); chrome.kill(); },
    };
  } catch (error) {
    socket?.close();
    chrome.kill();
    throw error;
  }
}
