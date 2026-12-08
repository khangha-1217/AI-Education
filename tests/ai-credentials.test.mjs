import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { encryptCredential, decryptCredential } from "../lib/ai-credentials.ts";

test("AI keys are sealed per owner and provider", () => {
  const original = process.env.AI_CREDENTIAL_ENCRYPTION_KEY;
  process.env.AI_CREDENTIAL_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  try {
    const sealed = encryptCredential("teacher-a", "openai", "private-example-key");
    assert.ok(!sealed.includes("private-example-key"));
    assert.equal(decryptCredential("teacher-a", "openai", sealed), "private-example-key");
    assert.throws(() => decryptCredential("teacher-b", "openai", sealed));
    assert.throws(() => decryptCredential("teacher-a", "google", sealed));
    assert.notEqual(encryptCredential("teacher-a", "openai", "private-example-key"), sealed);
  } finally {
    if (original === undefined) delete process.env.AI_CREDENTIAL_ENCRYPTION_KEY;
    else process.env.AI_CREDENTIAL_ENCRYPTION_KEY = original;
  }
});

test("teachers cannot read each other's AI credential metadata or ciphertext", async () => {
  const db = new PGlite();
  const first = "10000000-0000-4000-8000-000000000001";
  const second = "10000000-0000-4000-8000-000000000002";
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;`);
    await db.query("insert into auth.users values ($1),($2)", [first, second]);
    for (const name of ["001_workspace.sql", "005_ai_credentials.sql"])
      await db.exec(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8"));
    await db.exec("set role authenticated");
    for (const owner of [first, second]) {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
      await db.query("insert into public.workspaces values ($1,'Teacher','vi')", [owner]);
    }
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [first]);
    await db.query("insert into public.ai_credentials(owner_id,provider,model,encrypted_key) values ($1,'openai','model',$2)", [first, "x".repeat(40)]);
    assert.equal((await db.query("select model from public.ai_credentials")).rows.length, 1);
    await db.query("select public.save_ai_credential('openai','new-model',$1)", ["y".repeat(40)]);
    assert.equal((await db.query("select model from public.ai_credentials")).rows[0].model, "new-model");
    await assert.rejects(db.query("select encrypted_key from public.ai_credentials"), { code: "42501" });
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [second]);
    assert.equal((await db.query("select model from public.ai_credentials")).rows.length, 0);
    assert.equal((await db.query("delete from public.ai_credentials where owner_id=$1 returning model", [first])).rows.length, 0);
  } finally { await db.close(); }
});
