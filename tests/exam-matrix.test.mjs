import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { allocateQuestions, parseMatrix, validateExam, validExamQuestions } from "../lib/exams.ts";

const cells = [{ topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", count: 2, points: 4 },
  { topic: "Essay", kind: "essay", difficulty: "application", count: 1, points: 6 }];
const bank = [{ id: "10000000-0000-4000-8000-000000000001", topic: "Grammar", kind: "multiple_choice", difficulty: "recognition", prompt: "Choose", options: ["A", "B"], answer_index: 1, grading_guide: null }];

test("matrix validation finds missing cells and keeps a question snapshot", () => {
  assert.deepEqual(parseMatrix(cells), cells);
  assert.equal(parseMatrix([{ ...cells[0], count: 0 }]), null);
  assert.equal(parseMatrix([{ ...cells[0], points: 0.29 }])?.[0].points, 0.29);
  assert.equal(parseMatrix([cells[0], cells[0]]), null);
  const selected = allocateQuestions(cells, bank);
  bank[0].prompt = "Changed in bank";
  assert.equal(selected[0].prompt, "Choose");
  assert.equal(validExamQuestions(selected, cells), true);
  assert.deepEqual(validateExam(cells, selected).map(row => [row.expected, row.actual, row.targetPoints, row.actualPoints]), [[2, 1, 4, 2], [1, 0, 6, 0]]);
});

test("exam draft optimistic save and owner access", async () => {
  const db = new PGlite();
  const first = "10000000-0000-4000-8000-000000000001";
  const second = "10000000-0000-4000-8000-000000000002";
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;`);
    await db.query("insert into auth.users values ($1),($2)", [first, second]);
    for (const name of ["001_workspace.sql", "004_exam_drafts.sql"])
      await db.exec(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8"));
    await db.exec("set role authenticated");
    for (const owner of [first, second]) {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
      await db.query("insert into public.workspaces values ($1,'Teacher','vi')", [owner]);
    }
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [first]);
    const { rows: [created] } = await db.query("select * from public.save_exam_draft(null,null,'Exam',$1::jsonb,'[]'::jsonb)", [JSON.stringify(cells)]);
    assert.equal(created.version, 1);
    const { rows: [saved] } = await db.query("select * from public.save_exam_draft($1,1,'Edited',$2::jsonb,'[]'::jsonb)", [created.id, JSON.stringify(cells)]);
    assert.equal(saved.version, 2);
    assert.equal((await db.query("select (public.save_exam_draft($1,1,'Stale',$2::jsonb,'[]'::jsonb)).id", [created.id, JSON.stringify(cells)])).rows[0].id, null);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [second]);
    assert.equal((await db.query("select * from public.exam_drafts")).rows.length, 0);
    assert.equal((await db.query("select (public.save_exam_draft($1,2,'Other',$2::jsonb,'[]'::jsonb)).id", [created.id, JSON.stringify(cells)])).rows[0].id, null);
  } finally { await db.close(); }
});
