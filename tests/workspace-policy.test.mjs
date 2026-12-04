import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("teachers can manage their own workspace and guests cannot read it", async () => {
  const db = new PGlite();
  const first = "10000000-0000-4000-8000-000000000001";
  const second = "10000000-0000-4000-8000-000000000002";
  try {
    // Supply the Supabase Auth boundary for this isolated PostgreSQL database.
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select current_setting('request.jwt.claim.sub', true)::uuid $$;
      grant usage on schema auth to authenticated;
    `);
    await db.query("insert into auth.users values ($1), ($2)", [first, second]);
    const migration = new URL("../supabase/migrations/001_workspace.sql", import.meta.url);
    await db.exec(await readFile(migration, "utf8"));
    await db.exec("set role authenticated");
    for (const owner of [first, second]) {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
      await db.query("insert into public.workspaces values ($1, 'Teacher', 'vi')", [owner]);
    }
    const visible = await db.query("select owner_id from public.workspaces");
    assert.deepEqual(visible.rows, [{ owner_id: second }]);
    const overwrite = await db.query("update public.workspaces set language='en' where owner_id=$1 returning owner_id", [first]);
    assert.equal(overwrite.rows.length, 0);
    await assert.rejects(
      db.query("update public.workspaces set owner_id=$1 where owner_id=$2", [first, second]),
      { code: "42501" },
    );
    await db.exec("reset role; set role anon");
    await assert.rejects(db.query("select * from public.workspaces"), { code: "42501" });
  } finally {
    await db.close();
  }
});
