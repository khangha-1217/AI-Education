import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import mammoth from "mammoth";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { PGlite } from "@electric-sql/pglite";
import {
  buildDocxDocument,
  buildPdfDocument,
  isLessonExportPayload,
  lessonExportToDocument,
  resolvePdfFonts,
  sanitizeExportFilename,
} from "../lib/document-export.ts";

test("DOCX and PDF exports preserve outline and full lesson sections with Vietnamese diacritics", async () => {
  const fullPayload = {
    mode: "full",
    subject: "Ngữ văn",
    grade: "7",
    topic: "Đọc hiểu văn bản: Lòng yêu nước",
    periods: 2,
    objectives: "Học sinh nhận biết biện pháp tu từ và vận dụng viết đoạn văn.",
    outputLanguage: "vi",
    templateCode: "full-thcs-5512-v1",
    templateVersion: 1,
    templateSource: "Công văn 5512/BGDĐT-GDTrH (2020)",
    version: 3,
    sections: [
      { key: "objectives", title: "Mục tiêu", body: "Phân tích nội dung và nghệ thuật: ă â đ ê ô ơ ư ế ệ ạ ữ." },
      { key: "preparation", title: "Chuẩn bị", body: "Phiếu học tập và bảng phụ cho lớp 7A." },
      { key: "activities", title: "Hoạt động dạy học", body: "Thảo luận nhóm theo cặp đôi." },
      { key: "practice", title: "Luyện tập", body: "Trả lời câu hỏi trắc nghiệm ngắn." },
      { key: "application", title: "Vận dụng", body: "Viết đoạn văn 5 câu tại nhà." },
    ],
  };

  assert.equal(isLessonExportPayload(fullPayload), true);
  assert.equal(sanitizeExportFilename("Đọc hiểu: Bài 1/2?", "pdf"), "Đọc hiểu- Bài 1-2-.pdf");

  const doc = lessonExportToDocument(fullPayload);
  const docxBytes = await buildDocxDocument(doc);
  assert.equal(docxBytes[0], 0x50);
  assert.equal(docxBytes[1], 0x4b);
  const extractedDocx = await mammoth.extractRawText({ buffer: Buffer.from(docxBytes) });
  assert.match(extractedDocx.value, /Đọc hiểu văn bản: Lòng yêu nước/);
  assert.match(extractedDocx.value, /Hoạt động dạy học/);
  assert.match(extractedDocx.value, /ă â đ ê ô ơ ư ế ệ ạ ữ/);

  const fonts = resolvePdfFonts();
  assert.ok(fonts, "A Unicode TTF font must be available on the test machine for PDF export");
  const pdfBytes = await buildPdfDocument(doc, fonts);
  assert.equal(Buffer.from(pdfBytes.slice(0, 5)).toString("ascii"), "%PDF-");
  const pdf = await getDocument({ data: pdfBytes, useSystemFonts: true }).promise;
  let pdfText = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    pdfText += content.items.map(item => item.str).join(" ") + "\n";
  }
  assert.match(pdfText, /Đọc hiểu văn bản: Lòng yêu nước/);
  assert.match(pdfText, /Vận dụng/);
  assert.match(pdfText, /ă â đ ê ô ơ ư ế ệ ạ ữ/);
});

test("lesson export queue is idempotent, snapshots saved version, enforces owner access, and handles deletion", async () => {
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
    for (const name of ["001_workspace.sql", "004_exam_drafts.sql", "005_ai_credentials.sql", "006_lesson_core.sql"]) {
      await db.exec(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8"));
    }
    const queue007 = (await readFile(new URL("../supabase/migrations/007_lesson_queue.sql", import.meta.url), "utf8"))
      .replace("create extension if not exists pgmq;", "");
    await db.exec(queue007);
    await db.exec(await readFile(new URL("../supabase/migrations/009_cancel_deleted_lesson_jobs.sql", import.meta.url), "utf8"));
    await db.exec(await readFile(new URL("../supabase/migrations/012_document_exports.sql", import.meta.url), "utf8"));

    await db.exec("set role authenticated");
    for (const userId of [owner, other]) {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
      await db.query("insert into public.workspaces values ($1, 'Teacher', 'vi')", [userId]);
    }
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
    const { rows: [draft] } = await db.query(`insert into public.lesson_drafts
      (owner_id,mode,subject,grade,topic,periods,objectives,output_language,template_code,template_version)
      values ($1,'outline','Ngữ văn','7','Thơ bốn chữ',2,'Hiểu thể thơ','vi','outline-v1',1) returning id, version`, [owner]);

    // Empty draft cannot be exported yet.
    await assert.rejects(
      db.query("select * from public.enqueue_lesson_export($1, 1, 'docx', $2)", [draft.id, req1]),
      /empty_draft/,
    );

    const sectionsV2 = [{ key: "objectives", title: "Mục tiêu", body: "Nội dung đã chỉnh" }];
    const { rows: [savedV2] } = await db.query(
      "select * from public.save_lesson_draft($1, 1, $2::jsonb)",
      [draft.id, JSON.stringify(sectionsV2)],
    );
    assert.equal(savedV2.version, 2);

    // Stale draft version is rejected.
    await assert.rejects(
      db.query("select * from public.enqueue_lesson_export($1, 1, 'docx', $2)", [draft.id, req1]),
      /version_conflict/,
    );

    // Valid enqueue is idempotent on same request_id + format + version, and rejects conflicts.
    const { rows: [job1] } = await db.query(
      "select * from public.enqueue_lesson_export($1, 2, 'docx', $2)",
      [draft.id, req1],
    );
    assert.equal(job1.status, "queued");
    assert.equal(job1.payload.sections[0].body, "Nội dung đã chỉnh");
    assert.equal((await db.query("select * from public.enqueue_lesson_export($1, 2, 'docx', $2)", [draft.id, req1])).rows[0].id, job1.id);
    await assert.rejects(
      db.query("select * from public.enqueue_lesson_export($1, 2, 'pdf', $2)", [draft.id, req1]),
      /request_conflict/,
    );

    // Worker claims and fails -> lesson draft stays untouched and job can retry.
    await db.exec("reset role; set role service_role");
    const { rows: [claim1] } = await db.query("select * from public.claim_export_job()");
    assert.equal(claim1.job_id, job1.id);
    assert.equal((await db.query("select public.finish_export_job($1, $2, $3, null, 'temporary') as ok", [
      claim1.job_id, claim1.msg_id, claim1.claim_token,
    ])).rows[0].ok, true);

    await db.exec("reset role; set role authenticated");
    const { rows: [retried] } = await db.query("select * from public.retry_export_job($1)", [job1.id]);
    assert.equal(retried.status, "queued");

    // Worker completes retry and registers export_files.
    await db.exec("reset role; set role service_role");
    const { rows: [claim2] } = await db.query("select * from public.claim_export_job()");
    const filePayload = [{ role: "document", filename: "Tho bon chu.docx", file_path: `${owner}/${job1.id}/document.docx`, file_size: 2048 }];
    assert.equal((await db.query("select public.finish_export_job($1, $2, $3, $4::jsonb, null) as ok", [
      claim2.job_id, claim2.msg_id, claim2.claim_token, JSON.stringify(filePayload),
    ])).rows[0].ok, true);

    // Other teacher cannot see export_jobs, export_files, or enqueue/retry.
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [other]);
    assert.equal((await db.query("select * from public.export_jobs")).rows.length, 0);
    assert.equal((await db.query("select * from public.export_files")).rows.length, 0);
    await assert.rejects(db.query("select * from public.retry_export_job($1)", [job1.id]), /job_missing/);
    await assert.rejects(db.query("select * from public.enqueue_lesson_export($1, 2, 'pdf', $2)", [draft.id, req2]), /draft_missing/);

    // Owner sees file and can delete it.
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
    const files = (await db.query("select id from public.export_files where target_id = $1", [draft.id])).rows;
    assert.equal(files.length, 1);
    await db.query("delete from public.export_files where id = $1", [files[0].id]);
    assert.equal((await db.query("select id from public.export_files where target_id = $1", [draft.id])).rows.length, 0);

    // Deleting draft while an export job is running cancels the job and does not restore the draft.
    const { rows: [job2] } = await db.query(
      "select * from public.enqueue_lesson_export($1, 2, 'pdf', $2)",
      [draft.id, req3],
    );
    await db.exec("reset role; set role service_role");
    const { rows: [claim3] } = await db.query("select * from public.claim_export_job()");
    assert.equal(claim3.job_id, job2.id);

    await db.exec("reset role; set role authenticated");
    await db.query("delete from public.lesson_drafts where id = $1", [draft.id]);
    const { rows: [cancelled] } = await db.query("select status, error_code from public.export_jobs where id = $1", [job2.id]);
    assert.deepEqual(cancelled, { status: "failed", error_code: "draft_deleted" });

    await db.exec("reset role; set role service_role");
    assert.equal((await db.query("select public.finish_export_job($1, $2, $3, $4::jsonb, null) as ok", [
      claim3.job_id, claim3.msg_id, claim3.claim_token, JSON.stringify(filePayload),
    ])).rows[0].ok, false);
    await db.exec("reset role; set role authenticated");
    assert.equal((await db.query("select id from public.lesson_drafts where id = $1", [draft.id])).rows.length, 0);
  } finally {
    await db.close();
  }
});
