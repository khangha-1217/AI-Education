import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { validExamQuestions } from "../lib/exams.ts";
import {
  EXAM_SUGGESTION_PROMPT_VERSION,
  EXAM_SUGGESTION_SCHEMA_VERSION,
  examSuggestionPrompt,
  findMissingCells,
  parseProviderExamSuggestions,
} from "../lib/exam-suggestions.ts";

const cells = [
  { topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", count: 2, points: 4 },
  { topic: "Writing", kind: "essay", difficulty: "application", count: 1, points: 6 },
];

test("missing cell detection handles both sufficient and incomplete matrices", () => {
  const fullQuestions = [
    {
      id: "10000000-0000-4000-8000-000000000001",
      bank_id: "10000000-0000-4000-8000-000000000001",
      cell: 0,
      points: 2,
      topic: "Grammar",
      kind: "multiple_choice",
      difficulty: "recognition",
      prompt: "Q1",
      options: ["A", "B"],
      answer_index: 0,
      grading_guide: null,
    },
    {
      id: "10000000-0000-4000-8000-000000000002",
      bank_id: "10000000-0000-4000-8000-000000000002",
      cell: 0,
      points: 2,
      topic: "Grammar",
      kind: "multiple_choice",
      difficulty: "recognition",
      prompt: "Q2",
      options: ["A", "B"],
      answer_index: 1,
      grading_guide: null,
    },
    {
      id: "10000000-0000-4000-8000-000000000003",
      bank_id: "10000000-0000-4000-8000-000000000003",
      cell: 1,
      points: 6,
      topic: "Writing",
      kind: "essay",
      difficulty: "application",
      prompt: "Q3",
      options: null,
      answer_index: null,
      grading_guide: "Rubric",
    },
  ];
  assert.deepEqual(findMissingCells(cells, fullQuestions), []);
  assert.deepEqual(findMissingCells(cells, [fullQuestions[0]]), [
    { cell: 0, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", missingCount: 1, pointsPerQuestion: 2 },
    { cell: 1, topic: "Writing", kind: "essay", difficulty: "application", missingCount: 1, pointsPerQuestion: 6 },
  ]);
});

test("provider exam suggestions validate schema, prompt version, cell metadata and approval invariant", () => {
  assert.match(examSuggestionPrompt("en"), new RegExp(`Prompt version ${EXAM_SUGGESTION_PROMPT_VERSION}`));
  assert.match(examSuggestionPrompt("en"), new RegExp(`Output schema version ${EXAM_SUGGESTION_SCHEMA_VERSION}`));
  assert.match(examSuggestionPrompt("en"), /English/);
  assert.match(examSuggestionPrompt("vi"), /Vietnamese/);

  const missing = [
    { cell: 0, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", missingCount: 1, pointsPerQuestion: 2 },
    { cell: 1, topic: "Writing", kind: "essay", difficulty: "application", missingCount: 1, pointsPerQuestion: 6 },
  ];
  const ids = ["30000000-0000-4000-8000-000000000001", "30000000-0000-4000-8000-000000000002"];
  let idx = 0;
  const validPayload = JSON.stringify({
    suggestions: [
      {
        cell: 0,
        topic: "Grammar",
        kind: "multiple_choice",
        difficulty: "recognition",
        prompt: "Choose the correct verb",
        options: ["go", "goes"],
        answer_index: 1,
        grading_guide: null,
      },
      {
        cell: 1,
        topic: "Writing",
        kind: "essay",
        difficulty: "application",
        prompt: "Write a short paragraph.",
        options: null,
        answer_index: null,
        grading_guide: "Check grammar and coherence.",
      },
    ],
  });
  const parsed = parseProviderExamSuggestions(validPayload, missing, () => ids[idx++]);
  assert.ok(parsed);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].points, 2);
  assert.equal(parsed[1].points, 6);

  assert.equal(parseProviderExamSuggestions("not json", missing), null);
  assert.equal(parseProviderExamSuggestions(JSON.stringify({ suggestions: [] }), missing), null);
  assert.equal(parseProviderExamSuggestions(JSON.stringify({
    suggestions: [
      { cell: 0, topic: "Wrong", kind: "multiple_choice", difficulty: "recognition", prompt: "Q", options: ["A", "B"], answer_index: 0, grading_guide: null },
      { cell: 1, topic: "Writing", kind: "essay", difficulty: "application", prompt: "Q2", options: null, answer_index: null, grading_guide: "G" },
    ],
  }), missing), null);
  assert.equal(parseProviderExamSuggestions(JSON.stringify({
    suggestions: [
      { cell: 0, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "Q", options: ["A", "B"], answer_index: 5, grading_guide: null },
      { cell: 1, topic: "Writing", kind: "essay", difficulty: "application", prompt: "Q2", options: null, answer_index: null, grading_guide: "G" },
    ],
  }), missing), null);
  assert.equal(parseProviderExamSuggestions(JSON.stringify({
    suggestions: [
      { cell: 0, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "Q", options: ["A", "B"], answer_index: 0, grading_guide: null },
      { cell: 1, topic: "Writing", kind: "essay", difficulty: "application", prompt: "Q2", options: null, answer_index: null, grading_guide: "" },
    ],
  }), missing), null);

  // Exam snapshot accepts approved AI questions with bank_id: null, and rejects unapproved AI questions.
  const approvedAiQuestion = {
    ...parsed[0],
    bank_id: null,
    source: "ai",
    ai_approved: true,
    suggestion_job_id: "40000000-0000-4000-8000-000000000001",
  };
  assert.equal(validExamQuestions([approvedAiQuestion], cells), true);
  assert.equal(validExamQuestions([{ ...approvedAiQuestion, ai_approved: false }], cells), false);
});

test("exam suggestion jobs handle idempotency, shared quota, retry, late edits, bank approval, and owner isolation", async () => {
  const db = new PGlite();
  const owner = "10000000-0000-4000-8000-000000000001";
  const other = "10000000-0000-4000-8000-000000000002";
  const req1 = "20000000-0000-4000-8000-000000000001";
  const req2 = "20000000-0000-4000-8000-000000000002";
  const req3 = "20000000-0000-4000-8000-000000000003";
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
      create schema storage;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
      create table storage.objects(bucket_id text,name text);
      create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1,'/') $$;
      create schema pgmq;
      create table pgmq.messages(msg_id bigserial primary key, queue_name text, message jsonb not null, visible boolean not null default true);
      create function pgmq.create(text) returns void language sql as $$ select null::void $$;
      create function pgmq.send(text, jsonb) returns setof bigint language sql as $$
        insert into pgmq.messages(queue_name, message) values ($1, $2) returning msg_id $$;
      create function pgmq.read(text, integer, integer) returns table(msg_id bigint, message jsonb)
        language sql as $$ update pgmq.messages set visible = false
          where msg_id in (select m.msg_id from pgmq.messages m where m.queue_name = $1 and m.visible order by m.msg_id limit $3)
          returning pgmq.messages.msg_id, pgmq.messages.message $$;
      create function pgmq.archive(text, bigint) returns boolean language plpgsql as $$
        begin delete from pgmq.messages where msg_id = $2; return found; end $$;`);
    await db.query("insert into auth.users values ($1),($2)", [owner, other]);
    for (const name of [
      "001_workspace.sql",
      "003_question_bank.sql",
      "004_exam_drafts.sql",
      "005_ai_credentials.sql",
      "006_lesson_core.sql",
    ]) {
      await db.exec(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8"));
    }
    const queue007 = (await readFile(new URL("../supabase/migrations/007_lesson_queue.sql", import.meta.url), "utf8"))
      .replace("create extension if not exists pgmq;", "");
    await db.exec(queue007);
    await db.exec(await readFile(new URL("../supabase/migrations/008_question_import.sql", import.meta.url), "utf8"));
    await db.exec(await readFile(new URL("../supabase/migrations/009_cancel_deleted_lesson_jobs.sql", import.meta.url), "utf8"));
    await db.exec(await readFile(new URL("../supabase/migrations/010_worker_table_grants.sql", import.meta.url), "utf8"));
    await db.exec(await readFile(new URL("../supabase/migrations/011_exam_ai_suggestions.sql", import.meta.url), "utf8"));

    await db.exec("set role authenticated");
    for (const userId of [owner, other]) {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
      await db.query("insert into public.workspaces values ($1, 'Teacher', 'vi')", [userId]);
    }
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
    await db.query("select public.save_ai_credential('openai', 'gpt-test', $1)", ["x".repeat(40)]);
    await db.exec("reset role");
    await db.query("insert into public.ai_quota_limits values ($1, 1)", [owner]);
    await db.exec("set role authenticated");

    const { rows: [draft] } = await db.query(
      "select * from public.save_exam_draft(null, null, 'Midterm', $1::jsonb, '[]'::jsonb)",
      [JSON.stringify(cells)],
    );
    const payload = {
      title: "Midterm",
      outputLanguage: "en",
      missingCells: [{ cell: 0, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", missingCount: 1, pointsPerQuestion: 2 }],
    };

    const enqueue = (requestId, body = payload) => db.query(
      "select * from public.enqueue_exam_suggestion_job($1, $2, $3::jsonb, 'openai', 'gpt-test', 1, 1)",
      [draft.id, requestId, JSON.stringify(body)],
    );

    // Same request_id + same payload is idempotent and sends only 1 queue message.
    const { rows: [job1] } = await enqueue(req1);
    assert.equal(job1.status, "queued");
    assert.equal(job1.draft_version, 1);
    assert.equal((await enqueue(req1)).rows[0].id, job1.id);
    await db.exec("reset role");
    assert.equal((await db.query("select count(*)::int as c from pgmq.messages where queue_name = 'teacher_exam_suggestions'")).rows[0].c, 1);
    await db.exec("set role authenticated");

    // Reusing request_id with different input reports conflict; new request_id hits shared quota=1.
    await assert.rejects(enqueue(req1, { ...payload, outputLanguage: "vi" }), /request_conflict/);
    await assert.rejects(enqueue(req2), /quota_exceeded/);

    // Worker claims and fails with rate_limit -> releases quota and allows retry.
    await db.exec("reset role; set role service_role");
    const { rows: [claim1] } = await db.query("select * from public.claim_exam_suggestion_job()");
    assert.equal(claim1.job_id, job1.id);
    assert.equal((await db.query("select public.finish_exam_suggestion_job($1, $2, $3, null, 'rate_limit') as done", [
      claim1.job_id, claim1.msg_id, claim1.claim_token,
    ])).rows[0].done, true);

    await db.exec("reset role; set role authenticated");
    const { rows: [retried] } = await db.query("select * from public.retry_exam_suggestion_job($1)", [job1.id]);
    assert.equal(retried.status, "queued");
    assert.equal(retried.error_code, null);

    // Worker claims retry; teacher edits exam while job is running; late worker result preserves teacher edit!
    await db.exec("reset role; set role service_role");
    const { rows: [claim2] } = await db.query("select * from public.claim_exam_suggestion_job()");
    await db.exec("reset role; set role authenticated");
    const { rows: [editedDraft] } = await db.query(
      "select * from public.save_exam_draft($1, 1, 'Teacher Edited Title', $2::jsonb, '[]'::jsonb)",
      [draft.id, JSON.stringify(cells)],
    );
    assert.equal(editedDraft.version, 2);

    const suggestionId1 = "50000000-0000-4000-8000-000000000001";
    const suggestionId2 = "50000000-0000-4000-8000-000000000002";
    const aiResult = [
      { id: suggestionId1, cell: 0, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "AI Q1", options: ["A", "B"], answer_index: 0, grading_guide: null, points: 2 },
      { id: suggestionId2, cell: 0, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "AI Q2", options: ["C", "D"], answer_index: 1, grading_guide: null, points: 2 },
    ];
    await db.exec("reset role; set role service_role");
    assert.equal((await db.query("select public.finish_exam_suggestion_job($1, $2, $3, $4::jsonb, null) as done", [
      claim2.job_id, claim2.msg_id, claim2.claim_token, JSON.stringify(aiResult),
    ])).rows[0].done, true);

    await db.exec("reset role; set role authenticated");
    assert.equal((await db.query("select title from public.exam_drafts where id = $1", [draft.id])).rows[0].title, "Teacher Edited Title");
    const { rows: [doneJob] } = await db.query("select status, draft_version, result from public.exam_suggestion_jobs where id = $1", [job1.id]);
    assert.equal(doneJob.status, "succeeded");
    assert.equal(doneJob.draft_version, 1);
    assert.equal(doneJob.result.length, 2);

    // Unapproved questions cannot be saved to bank; only approved suggestion enters question_bank once.
    await assert.rejects(
      db.query("select public.save_approved_exam_suggestions_to_bank($1, $2::jsonb)", [
        job1.id,
        JSON.stringify([{ suggestion_id: suggestionId1, approved: false, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "AI Q1", options: ["A", "B"], answer_index: 0, grading_guide: null }]),
      ]),
      /unapproved_suggestion/,
    );

    const { rows: [{ saved_map: savedMap }] } = await db.query(
      "select public.save_approved_exam_suggestions_to_bank($1, $2::jsonb) as saved_map",
      [
        job1.id,
        JSON.stringify([{ suggestion_id: suggestionId1, approved: true, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "Teacher Edited AI Q1", options: ["A", "B"], answer_index: 1, grading_guide: null }]),
      ],
    );
    assert.ok(savedMap[suggestionId1]);
    assert.equal((await db.query("select count(*)::int as c from public.question_bank")).rows[0].c, 1);
    assert.equal((await db.query("select prompt from public.question_bank")).rows[0].prompt, "Teacher Edited AI Q1");

    // Duplicate bank save for same suggestion_id is rejected.
    await assert.rejects(
      db.query("select public.save_approved_exam_suggestions_to_bank($1, $2::jsonb)", [
        job1.id,
        JSON.stringify([{ suggestion_id: suggestionId1, approved: true, topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "Teacher Edited AI Q1", options: ["A", "B"], answer_index: 1, grading_guide: null }]),
      ]),
      /invalid_suggestions/,
    );

    // Other teacher cannot read or modify owner's jobs.
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [other]);
    assert.equal((await db.query("select id from public.exam_suggestion_jobs")).rows.length, 0);
    await assert.rejects(db.query("select * from public.retry_exam_suggestion_job($1)", [job1.id]), /job_missing/);

    // Shared quota: increase quota to 2, enqueue a lesson job, then exam job #3 hits quota_exceeded.
    await db.exec("reset role");
    await db.query("update public.ai_quota_limits set monthly_limit = 2 where owner_id = $1", [owner]);
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
    const { rows: [lessonDraft] } = await db.query(`insert into public.lesson_drafts
      (owner_id,mode,subject,grade,topic,periods,objectives,output_language,template_code,template_version)
      values ($1,'outline','English','7','Grammar',2,'Recognize tense','en','outline-v1',1) returning id`, [owner]);
    await db.query("select * from public.enqueue_lesson_job($1,$2,'{}'::jsonb,'openai','gpt-test')", [lessonDraft.id, req2]);
    await assert.rejects(enqueue(req3), /quota_exceeded/);
  } finally {
    await db.close();
  }
});
