import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("published resources are public and only administrators can change them", async () => {
  const db = new PGlite();
  const admin = "10000000-0000-4000-8000-000000000001";
  const teacher = "10000000-0000-4000-8000-000000000002";
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated, anon;
      create schema storage;
      create table storage.buckets(id text primary key, name text, public boolean, file_size_limit integer);
      create table storage.objects(name text, bucket_id text);
    `);
    await db.query("insert into auth.users values ($1), ($2)", [
      admin,
      teacher,
    ]);
    const migration = new URL(
      "../supabase/migrations/002_public_content.sql",
      import.meta.url,
    );
    await db.exec(await readFile(migration, "utf8"));
    await db.query("insert into public.site_admins values ($1)", [admin]);
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      admin,
    ]);
    const { rows } = await db.query(
      "insert into public.publications(kind,language,title,body,published) values ('guide','vi','Draft','Guide',false) returning id",
    );
    const id = rows[0].id;
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      teacher,
    ]);
    assert.deepEqual(
      (await db.query("select id from public.publications")).rows,
      [],
    );
    assert.equal(
      (
        await db.query(
          "update public.publications set published=true where id=$1 returning id",
          [id],
        )
      ).rows.length,
      0,
    );
    await assert.rejects(
      db.query(
        "insert into public.publications(kind,language,title) values ('guide','vi','Unauthorized')",
      ),
      { code: "42501" },
    );
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      admin,
    ]);
    await db.query(
      "update public.publications set published=true where id=$1",
      [id],
    );
    await db.exec("reset role; set role anon");
    assert.equal(
      (await db.query("select id from public.publications")).rows.length,
      1,
    );
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      admin,
    ]);
    await db.query(
      "update public.publications set published=false where id=$1",
      [id],
    );
    await db.exec("reset role; set role anon");
    assert.equal(
      (await db.query("select id from public.publications")).rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});
