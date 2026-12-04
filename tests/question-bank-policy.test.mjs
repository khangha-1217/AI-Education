import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("question bank rows and edits stay with their workspace owner", async () => {
  const db = new PGlite();
  const first = "10000000-0000-4000-8000-000000000001";
  const second = "10000000-0000-4000-8000-000000000002";
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
    `);
    await db.query("insert into auth.users values ($1), ($2)", [first, second]);
    for (const name of ["001_workspace.sql", "003_question_bank.sql"]) {
      await db.exec(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8"));
    }
    await db.exec("set role authenticated");
    for (const owner of [first, second]) {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
      await db.query("insert into public.workspaces values ($1, 'Teacher', 'vi')", [owner]);
    }
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [first]);
    const { rows } = await db.query(`
      insert into public.question_bank(owner_id,topic,kind,difficulty,prompt,options,answer_index)
      values ($1,'Grammar','multiple_choice','recognition','Choose the answer','["A","B"]',1)
      returning id
    `, [first]);
    const id = rows[0].id;
    await assert.rejects(db.query(`
      insert into public.question_bank(owner_id,topic,kind,difficulty,prompt,grading_guide)
      values ($1,'Essay','essay','application','Explain','Marking guide')
    `, [second]), { code: "42501" });
    await assert.rejects(db.query(`
      insert into public.question_bank(owner_id,topic,kind,difficulty,prompt,options,answer_index)
      values ($1,'Invalid','multiple_choice','recognition','Prompt','["A","B"]',3)
    `, [first]), { code: "23514" });
    await assert.rejects(db.query(`
      insert into public.question_bank(owner_id,topic,kind,difficulty,prompt,options,answer_index)
      values ($1,'Invalid','multiple_choice','recognition','Prompt','["A",""]',1)
    `, [first]), { code: "23514" });
    await assert.rejects(db.query(
      "update public.question_bank set owner_id=$1 where id=$2", [second, id],
    ), { code: "42501" });

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [second]);
    assert.equal((await db.query("select id from public.question_bank")).rows.length, 0);
    assert.equal((await db.query("update public.question_bank set topic='Changed' where id=$1 returning id", [id])).rows.length, 0);
    assert.equal((await db.query("delete from public.question_bank where id=$1 returning id", [id])).rows.length, 0);
    await assert.rejects(db.query(`
      insert into public.question_bank(owner_id,topic,kind,difficulty,prompt,grading_guide)
      values ($1,'Copied','essay','application','Prompt','Guide')
    `, [first]), { code: "42501" });

    await db.exec("reset role; set role anon");
    await assert.rejects(db.query("select * from public.question_bank"), { code: "42501" });
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [first]);
    assert.deepEqual((await db.query("select id from public.question_bank")).rows, [{ id }]);
  } finally {
    await db.close();
  }
});
