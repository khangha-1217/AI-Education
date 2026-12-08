import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("lesson enqueue is idempotent, quota bounded, and late results do not replace edits", async () => {
  const db = new PGlite();
  const owner = "10000000-0000-4000-8000-000000000001";
  const requestId = "20000000-0000-4000-8000-000000000001";
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
      create schema pgmq;
      create table pgmq.messages(msg_id bigserial primary key,message jsonb not null,visible boolean not null default true);
      create function pgmq.create(text) returns void language sql as $$ select null::void $$;
      create function pgmq.send(text,jsonb) returns setof bigint language sql as $$
        insert into pgmq.messages(message) values ($2) returning msg_id $$;
      create function pgmq.read(text,integer,integer) returns table(msg_id bigint,message jsonb)
        language sql as $$ update pgmq.messages set visible=false
          where msg_id in (select m.msg_id from pgmq.messages m where visible order by m.msg_id limit $3)
          returning pgmq.messages.msg_id,pgmq.messages.message $$;
      create function pgmq.archive(text,bigint) returns boolean language plpgsql as $$
        begin delete from pgmq.messages where msg_id=$2; return found; end $$;`);
    await db.query("insert into auth.users values ($1)", [owner]);
    for (const name of ["001_workspace.sql", "005_ai_credentials.sql", "006_lesson_core.sql"])
      await db.exec(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8"));
    const queueMigration = (await readFile(new URL("../supabase/migrations/007_lesson_queue.sql", import.meta.url), "utf8"))
      .replace("create extension if not exists pgmq;", "");
    await db.exec(queueMigration);
    await db.exec(await readFile(new URL("../supabase/migrations/009_cancel_deleted_lesson_jobs.sql", import.meta.url), "utf8"));
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
    await db.query("insert into public.workspaces values ($1,'Teacher','vi')", [owner]);
    await db.query("select public.save_ai_credential('openai','model',$1)", ["x".repeat(40)]);
    await db.exec("reset role");
    await db.query("insert into public.ai_quota_limits values ($1,1)", [owner]);
    await db.exec("set role authenticated");
    const { rows: [draft] } = await db.query(`insert into public.lesson_drafts
      (owner_id,mode,subject,grade,topic,periods,objectives,output_language,template_code,template_version)
      values ($1,'outline','English','7','Grammar',2,'Recognize tense','en','outline-v1',1) returning id`, [owner]);
    const payload = { mode: "outline", templateCode: "outline-v1", templateVersion: 1, subject: "English", grade: "7", topic: "Grammar", periods: 2, objectives: "Recognize tense", outputLanguage: "en" };
    const enqueue = (request, input = payload) => db.query(
      "select * from public.enqueue_lesson_job($1,$2,$3::jsonb,'openai','model')",
      [draft.id, request, JSON.stringify(input)]);
    const { rows: [first] } = await enqueue(requestId);
    assert.equal(first.status, "queued");
    assert.equal((await enqueue(requestId)).rows[0].id, first.id);
    await db.exec("reset role");
    assert.equal((await db.query("select count(*)::int as count from pgmq.messages")).rows[0].count, 1);
    await db.exec("set role authenticated");
    await assert.rejects(enqueue(requestId, { ...payload, topic: "Other" }), /request_conflict/);
    await assert.rejects(enqueue("20000000-0000-4000-8000-000000000002"), /quota_exceeded/);
    await db.exec("reset role; set role service_role");
    const { rows: [claimed] } = await db.query("select * from public.claim_lesson_job()");
    assert.equal(claimed.job_id, first.id);
    await db.exec("reset role; set role authenticated");
    const { rows: [saved] } = await db.query("select * from public.save_lesson_draft($1,1,$2::jsonb)",
      [draft.id, JSON.stringify([{ key: "objectives", title: "Goals", body: "Teacher edit" }])]);
    assert.equal(saved.version, 2);
    await db.exec("reset role; set role service_role");
    const generated = [{ key: "objectives", title: "AI Goals", body: "Generated" }];
    assert.equal((await db.query("select public.finish_lesson_job($1,$2,$3,$4::jsonb,null) as done",
      [claimed.job_id, claimed.msg_id, claimed.claim_token, JSON.stringify(generated)])).rows[0].done, true);
    assert.equal((await db.query("select public.finish_lesson_job($1,$2,$3,$4::jsonb,null) as done",
      [claimed.job_id, claimed.msg_id, claimed.claim_token, JSON.stringify(generated)])).rows[0].done, false);
    await db.exec("reset role; set role authenticated");
    assert.equal((await db.query("select sections from public.lesson_drafts where id=$1", [draft.id])).rows[0].sections[0].body, "Teacher edit");
    assert.equal((await db.query("select result from public.lesson_jobs where id=$1", [first.id])).rows[0].result[0].body, "Generated");

    const { rows: [otherDraft] } = await db.query(`insert into public.lesson_drafts
      (owner_id,mode,subject,grade,topic,periods,objectives,output_language,template_code,template_version)
      values ($1,'outline','English','7','Vocabulary',1,'Recognize words','en','outline-v1',1) returning id`, [owner]);
    await db.exec("reset role");
    await db.query("update public.ai_quota_limits set monthly_limit=2 where owner_id=$1", [owner]);
    await db.exec("set role authenticated");
    const { rows: [pending] } = await db.query(
      "select * from public.enqueue_lesson_job($1,$2,$3::jsonb,'openai','model')",
      [otherDraft.id, "20000000-0000-4000-8000-000000000003", JSON.stringify({ ...payload, topic: "Vocabulary" })]);
    await db.query("delete from public.lesson_drafts where id=$1", [otherDraft.id]);
    const { rows: [cancelled] } = await db.query("select status,error_code,draft_id from public.lesson_jobs where id=$1", [pending.id]);
    assert.deepEqual(cancelled, { status: "failed", error_code: "draft_deleted", draft_id: null });
    await db.exec("reset role; set role service_role");
    assert.equal((await db.query("select * from public.claim_lesson_job()")).rows.length, 0);
    await db.exec("reset role; set role authenticated");
    const { rows: [replacement] } = await db.query(`insert into public.lesson_drafts
      (owner_id,mode,subject,grade,topic,periods,objectives,output_language,template_code,template_version)
      values ($1,'outline','English','7','New topic',1,'Recognize words','en','outline-v1',1) returning id`, [owner]);
    const { rows: [active] } = await db.query(
      "select * from public.enqueue_lesson_job($1,$2,$3::jsonb,'openai','model')",
      [replacement.id, "20000000-0000-4000-8000-000000000004", JSON.stringify({ ...payload, topic: "New topic" })]);
    await db.exec("reset role; set role service_role");
    const { rows: [secondClaim] } = await db.query("select * from public.claim_lesson_job()");
    assert.equal(secondClaim.job_id, active.id);
    await db.exec("reset role; set role authenticated");
    await db.query("delete from public.lesson_drafts where id=$1", [replacement.id]);
    await db.exec("reset role; set role service_role");
    assert.equal((await db.query("select public.finish_lesson_job($1,$2,$3,$4::jsonb,null) as done",
      [secondClaim.job_id, secondClaim.msg_id, secondClaim.claim_token, JSON.stringify(generated)])).rows[0].done, false);
    await db.exec("reset role; set role authenticated");
    assert.equal((await db.query("select status,error_code from public.lesson_jobs where id=$1", [active.id])).rows[0].error_code, "draft_deleted");
  } finally { await db.close(); }
});
