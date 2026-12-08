import assert from "node:assert/strict";
import test from "node:test";

// Opt-in integration check against the running application and configured Supabase.
test("Google form redirects a browser to the provider without API key errors", {
  skip: !process.env.AUTH_TEST_ORIGIN,
}, async () => {
  const origin = process.env.AUTH_TEST_ORIGIN;
  const entry = await fetch(new URL("/auth?lang=vi", origin), { redirect: "manual" });
  const effectiveOrigin = entry.status === 307 ? new URL(entry.headers.get("location")).origin : origin;
  const page = entry.status === 307 ? await fetch(new URL("/auth?lang=vi", effectiveOrigin)) : entry;
  const html = await page.text();
  const action = html.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
  assert.ok(action, "Google sign-in form must contain a server action");
  const form = new FormData();
  form.set(action, "");
  form.set("method", "google");
  form.set("lang", "vi");
  const response = await fetch(new URL("/auth?lang=vi", effectiveOrigin), {
    method: "POST", body: form, redirect: "manual", headers: { Origin: effectiveOrigin },
  });
  assert.equal(response.status, 303);
  const location = new URL(response.headers.get("location"));
  assert.equal(location.searchParams.get("provider"), "google");
  assert.ok(location.searchParams.get("code_challenge"), "PKCE must remain enabled");
  assert.equal(new URL(location.searchParams.get("redirect_to")).origin, effectiveOrigin,
    "OAuth callback must return to the host that owns the PKCE cookie");
  const provider = await fetch(location, { redirect: "manual" });
  assert.equal(provider.status, 302, "Browser redirect must reach the provider");
  assert.equal(new URL(provider.headers.get("location")).hostname, "accounts.google.com");
});
