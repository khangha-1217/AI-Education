import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("import queue, source deletion and question confirmation stay owner-scoped", async () => {
  const db = new PGlite();
  const first = "10000000-0000-4000-8000-000000000001";
  const second = "10000000-0000-4000-8000-000000000002";
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
      create schema storage;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
      create table storage.objects(bucket_id text,name text);
      create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1,'/') $$;
      create schema pgmq; create table pgmq.messages(msg_id bigserial primary key,message jsonb,visible boolean default true);
      create function pgmq.create(text) returns void language sql as $$ select null::void $$;
      create function pgmq.send(text,jsonb) returns setof bigint language sql as $$ insert into pgmq.messages(message) values($2) returning msg_id $$;
      create function pgmq.read(text,integer,integer) returns table(msg_id bigint,message jsonb) language sql as $$
        update pgmq.messages set visible=false where msg_id in
          (select m.msg_id from pgmq.messages m where visible order by m.msg_id limit $3)
        returning pgmq.messages.msg_id,pgmq.messages.message $$;
      create function pgmq.archive(text,bigint) returns boolean language plpgsql as $$
        begin delete from pgmq.messages where msg_id=$2; return found; end $$;`);
    await db.query("insert into auth.users values ($1),($2)", [first, second]);
    for (const name of ["001_workspace.sql", "003_question_bank.sql", "005_ai_credentials.sql",
      "006_lesson_core.sql", "008_question_import.sql", "010_worker_table_grants.sql"])
      await db.exec(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8"));
    for (const table of ["ai_credentials", "lesson_templates", "question_sources", "ai_quota_limits"]) {
      const { rows: [permission] } = await db.query(`select
        has_table_privilege('service_role', $1, 'select') as can_read,
        has_table_privilege('service_role', $1, 'update') as can_update`, [`public.${table}`]);
      assert.deepEqual(permission, { can_read: true, can_update: false });
    }
    await db.exec("set role authenticated");
    for (const owner of [first, second]) {
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [owner]);
      await db.query("insert into public.workspaces values ($1,'Teacher','vi')", [owner]);
    }
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [first]);
    const { rows: [source] } = await db.query(`insert into public.question_sources(owner_id,filename,kind,file_size,file_path)
      values ($1,'sample.pdf','pdf',100,$2) returning id`, [first, `${first}/sample/source.pdf`]);
    await assert.rejects(db.query("select * from public.enqueue_question_import($1)", [source.id]), /source_missing/);
    assert.equal((await db.query("select public.mark_question_source_ready($1) as ready", [source.id])).rows[0].ready, true);
    const { rows: [job] } = await db.query("select * from public.enqueue_question_import($1)", [source.id]);
    assert.equal((await db.query("select * from public.enqueue_question_import($1)", [source.id])).rows[0].id, job.id);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [second]);
    assert.equal((await db.query("select id from public.question_sources")).rows.length, 0);
    assert.equal((await db.query("select id from public.question_import_jobs")).rows.length, 0);
    await assert.rejects(db.query("select * from public.enqueue_question_import($1)", [source.id]), /source_missing/);
    await db.exec("reset role; set role service_role");
    const { rows: [claimed] } = await db.query("select * from public.claim_question_import()");
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [first]);
    await db.query("delete from public.question_sources where id=$1", [source.id]);
    await db.exec("reset role; set role service_role");
    assert.equal((await db.query("select public.finish_question_import($1,$2,$3,'[]'::jsonb,'{}'::jsonb,null) as done",
      [claimed.job_id, claimed.msg_id, claimed.claim_token])).rows[0].done, true);
    await db.exec("reset role; set role authenticated");
    assert.equal((await db.query("select status,candidates from public.question_import_jobs where id=$1", [job.id])).rows[0].status, "failed");

    const { rows: [secondSource] } = await db.query(`insert into public.question_sources(owner_id,filename,kind,file_size,file_path,status)
      values ($1,'sample.docx','docx',100,$2,'ready') returning id`, [first, `${first}/second/source.docx`]);
    const { rows: [secondJob] } = await db.query("select * from public.enqueue_question_import($1)", [secondSource.id]);
    await db.exec("reset role; set role service_role");
    const { rows: [secondClaim] } = await db.query("select * from public.claim_question_import()");
    assert.equal((await db.query("select public.finish_question_import($1,$2,$3,'[]'::jsonb,'{}'::jsonb,null) as done",
      [secondClaim.job_id, secondClaim.msg_id, secondClaim.claim_token])).rows[0].done, true);
    await db.exec("reset role; set role authenticated");
    const selected = [
      { topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "Choose one", options: ["A", "B"], answer_index: 1, grading_guide: null },
      { topic: "Writing", kind: "essay", difficulty: "application", prompt: "Explain", options: null, answer_index: null, grading_guide: "Marking guide" },
    ];
    assert.equal((await db.query("select public.confirm_question_import($1,$2::jsonb) as count",
      [secondJob.id, JSON.stringify(selected)])).rows[0].count, 2);
    assert.equal((await db.query("select public.confirm_question_import($1,$2::jsonb) as count",
      [secondJob.id, JSON.stringify(selected)])).rows[0].count, 0);
    assert.equal((await db.query("select count(*)::int as count from public.question_bank")).rows[0].count, 2);
  } finally { await db.close(); }
});
