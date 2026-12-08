import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import mammoth from "mammoth";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { PGlite } from "@electric-sql/pglite";
import { checkExamExportReadiness, isExamExportPayload, validExamDraftQuestions } from "../lib/exams.ts";
import {
  buildDocxDocument,
  buildPdfDocument,
  examExportToDocuments,
  resolvePdfFonts,
} from "../lib/document-export.ts";

const cells = [
  { topic: "Ngữ văn 7", kind: "multiple_choice", difficulty: "recognition", count: 1, points: 4 },
  { topic: "Tập làm văn", kind: "essay", difficulty: "application", count: 1, points: 6 },
];

const validQuestions = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    bank_id: "10000000-0000-4000-8000-000000000001",
    cell: 0,
    points: 4,
    topic: "Ngữ văn 7",
    kind: "multiple_choice",
    difficulty: "recognition",
    prompt: "Biện pháp tu từ nào được dùng: ă â đ ê ô ơ ư?",
    options: ["So sánh", "Ẩn dụ"],
    answer_index: 1,
    grading_guide: null,
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    bank_id: null,
    cell: 1,
    points: 6,
    topic: "Tập làm văn",
    kind: "essay",
    difficulty: "application",
    prompt: "Viết đoạn văn ngắn nêu cảm nhận về quê hương.",
    options: null,
    answer_index: null,
    grading_guide: "Đủ bố cục 3 phần, diễn đạt mạch lạc (6 điểm).",
    source: "ai",
    ai_approved: true,
    suggestion_job_id: "20000000-0000-4000-8000-000000000001",
  },
];

test("exam export readiness checks cell counts, points, answers, and AI approvals", () => {
  assert.equal(checkExamExportReadiness(cells, validQuestions).ready, true);

  const missingCell = checkExamExportReadiness(cells, [validQuestions[0]]);
  assert.equal(missingCell.ready, false);
  assert.equal(missingCell.cellIssues.length, 1);
  assert.equal(missingCell.cellIssues[0].cellIndex, 1);

  const badPoints = checkExamExportReadiness(cells, [
    validQuestions[0],
    { ...validQuestions[1], points: 5 },
  ]);
  assert.equal(badPoints.ready, false);
  assert.equal(badPoints.totalPointsMatch, false);

  const unapprovedAi = checkExamExportReadiness(cells, [
    validQuestions[0],
    { ...validQuestions[1], ai_approved: false },
  ]);
  assert.equal(unapprovedAi.ready, false);
  assert.deepEqual(unapprovedAi.questionIssues[0].reasons, ["ai_approval"]);

  const missingGuide = checkExamExportReadiness(cells, [
    validQuestions[0],
    { ...validQuestions[1], grading_guide: "   " },
  ]);
  assert.equal(missingGuide.ready, false);
  assert.deepEqual(missingGuide.questionIssues[0].reasons, ["grading_guide"]);

  // Draft save validation still permits saving incomplete or unapproved drafts for later editing.
  assert.equal(validExamDraftQuestions([
    { ...validQuestions[0], points: 0 },
    { ...validQuestions[1], grading_guide: "", ai_approved: false },
  ], cells), true);
});

test("exam DOCX and PDF export generate separate exam paper and answer key with Vietnamese diacritics", async () => {
  const payload = {
    title: "Đề kiểm tra Ngữ văn 7",
    matrix: cells,
    questions: validQuestions,
    version: 2,
    language: "vi",
  };
  assert.equal(isExamExportPayload(payload), true);

  const docs = examExportToDocuments(payload);
  const examDocx = await buildDocxDocument(docs.exam);
  const keyDocx = await buildDocxDocument(docs.answerKey);
  const examText = (await mammoth.extractRawText({ buffer: Buffer.from(examDocx) })).value;
  const keyText = (await mammoth.extractRawText({ buffer: Buffer.from(keyDocx) })).value;

  assert.match(examText, /Biện pháp tu từ nào được dùng: ă â đ ê ô ơ ư\?/);
  assert.doesNotMatch(examText, /Đáp án đúng:/);
  assert.doesNotMatch(examText, /Đủ bố cục 3 phần/);
  assert.match(keyText, /Đáp án đúng: B\. Ẩn dụ/);
  assert.match(keyText, /Đủ bố cục 3 phần, diễn đạt mạch lạc/);

  const fonts = resolvePdfFonts();
  assert.ok(fonts, "Unicode TTF font required for PDF export");
  const examPdf = await buildPdfDocument(docs.exam, fonts);
  const keyPdf = await buildPdfDocument(docs.answerKey, fonts);

  const readPdfText = async bytes => {
    const pdf = await getDocument({ data: bytes, useSystemFonts: true }).promise;
    let out = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      out += (await page.getTextContent()).items.map(item => item.str).join(" ") + "\n";
    }
    return out;
  };
  const examPdfText = await readPdfText(examPdf);
  const keyPdfText = await readPdfText(keyPdf);
  assert.match(examPdfText, /Đề kiểm tra Ngữ văn 7/);
  assert.doesNotMatch(examPdfText, /Đáp án đúng:/);
  assert.match(keyPdfText, /Đáp án đúng: B\. Ẩn dụ/);
  assert.match(keyPdfText, /Đủ bố cục 3 phần/);
});

test("exam export RPC validates readiness, versions, two-file completion, owner isolation, and deletion", async () => {
  const db = new PGlite();
  const owner = "10000000-0000-4000-8000-000000000001";
  const other = "10000000-0000-4000-8000-000000000002";
  const req1 = "20000000-0000-4000-8000-000000000001";
  const req2 = "20000000-0000-4000-8000-000000000002";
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
    for (const name of ["001_workspace.sql", "003_question_bank.sql", "004_exam_drafts.sql", "005_ai_credentials.sql", "006_lesson_core.sql"]) {
      await db.exec(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8"));
    }
    const queue007 = (await readFile(new URL("../supabase/migrations/007_lesson_queue.sql", import.meta.url), "utf8"))
      .replace("create extension if not exists pgmq;", "");
    await db.exec(queue007);
    await db.exec(await readFile(new URL("../supabase/migrations/009_cancel_deleted_lesson_jobs.sql", import.meta.url), "utf8"));
    await db.exec(await readFile(new URL("../supabase/migrations/012_document_exports.sql", import.meta.url), "utf8"));
    await db.exec(await readFile(new URL("../supabase/migrations/013_exam_exports.sql", import.meta.url), "utf8"));

    await db.exec("set role authenticated");
    for (const userId of [owner, other]) {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
      await db.query("insert into public.workspaces values ($1, 'Teacher', 'vi')", [userId]);
    }
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);

    // Incomplete draft saves cleanly, but enqueue_exam_export rejects it.
    const { rows: [incomplete] } = await db.query(
      "select * from public.save_exam_draft(null, null, 'Test Exam', $1::jsonb, $2::jsonb)",
      [JSON.stringify(cells), JSON.stringify([validQuestions[0]])],
    );
    await assert.rejects(
      db.query("select * from public.enqueue_exam_export($1, 1, 'pdf', $2, 'vi')", [incomplete.id, req1]),
      /exam_not_ready/,
    );

    // Complete exam with approved AI question updates to v2 and enqueues export.
    const { rows: [readyDraft] } = await db.query(
      "select * from public.save_exam_draft($1, 1, 'Test Exam', $2::jsonb, $3::jsonb)",
      [incomplete.id, JSON.stringify(cells), JSON.stringify(validQuestions)],
    );
    assert.equal(readyDraft.version, 2);

    await assert.rejects(
      db.query("select * from public.enqueue_exam_export($1, 1, 'pdf', $2, 'vi')", [readyDraft.id, req1]),
      /version_conflict/,
    );

    const { rows: [job1] } = await db.query(
      "select * from public.enqueue_exam_export($1, 2, 'pdf', $2, 'vi')",
      [readyDraft.id, req1],
    );
    assert.equal(job1.status, "queued");
    assert.equal(job1.payload.version, 2);

    // Worker claims and produces two files (exam + answer_key) tied to v2 even if draft is edited to v3.
    await db.exec("reset role; set role service_role");
    const { rows: [claim1] } = await db.query("select * from public.claim_export_job()");
    await db.exec("reset role; set role authenticated");
    await db.query(
      "select * from public.save_exam_draft($1, 2, 'Edited to v3', $2::jsonb, $3::jsonb)",
      [readyDraft.id, JSON.stringify(cells), JSON.stringify(validQuestions)],
    );
    await db.exec("reset role; set role service_role");
    const twoFiles = [
      { role: "document", filename: "Exam.pdf", file_path: `${owner}/${job1.id}/document.pdf`, file_size: 1200 },
      { role: "answer_key", filename: "AnswerKey.pdf", file_path: `${owner}/${job1.id}/answer-key.pdf`, file_size: 1000 },
    ];
    assert.equal((await db.query("select public.finish_export_job($1, $2, $3, $4::jsonb, null) as ok", [
      claim1.job_id, claim1.msg_id, claim1.claim_token, JSON.stringify(twoFiles),
    ])).rows[0].ok, true);

    // Other teacher is denied; owner sees both v2 files.
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [other]);
    assert.equal((await db.query("select * from public.export_files")).rows.length, 0);
    await assert.rejects(db.query("select * from public.enqueue_exam_export($1, 3, 'docx', $2, 'en')", [readyDraft.id, req2]), /draft_missing/);

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
    const files = (await db.query("select role, target_version from public.export_files where target_id = $1 order by role", [readyDraft.id])).rows;
    assert.deepEqual(files, [
      { role: "answer_key", target_version: 2 },
      { role: "document", target_version: 2 },
    ]);

    // Deleting draft cancels queued/running exam export jobs.
    const { rows: [job2] } = await db.query(
      "select * from public.enqueue_exam_export($1, 3, 'docx', $2, 'en')",
      [readyDraft.id, req2],
    );
    await db.query("delete from public.exam_drafts where id = $1", [readyDraft.id]);
    const { rows: [cancelled] } = await db.query("select status, error_code from public.export_jobs where id = $1", [job2.id]);
    assert.deepEqual(cancelled, { status: "failed", error_code: "draft_deleted" });
  } finally {
    await db.close();
  }
});
