# Local application configuration

Copy `.env.example` to `.env.local` and set the Supabase project URL, publishable key and the application's origin. Run the migrations in order in the target Supabase database.

For local browser testing, use `npm run dev` and open `http://localhost:3000`.
Keep the browser host and dev server hostname the same so cookies survive the
navigation after Server Actions and Google OAuth callbacks.

Enable email confirmation in Supabase Auth. Enable Google under Auth providers and configure its client credentials in Supabase. Register the Supabase provider callback with Google and allow the application's `/auth/callback` redirect for both `?lang=vi` and `?lang=en`. Verification links use the same browser that initiated registration.

## Public resources and guides

Apply `002_public_content.sql` in the Supabase SQL Editor after `001_workspace.sql`.
The migration creates the publication tables, administrator role, and private
Storage bucket `publications`. Copy the chosen administrator's UUID from
Authentication → Users and run this statement in the same project's SQL Editor.

```sql
insert into public.site_admins (user_id)
values ('YOUR_AUTH_USER_UUID');
```

That account can open `/library/admin`. Visitors can open `/library`.

## Personal question bank

Apply `003_question_bank.sql` in the same Supabase project's SQL Editor after
`001_workspace.sql`. It adds the private `question_bank` table and policies
that allow each signed-in teacher to read and change only their own questions.
The workspace page links to `/workspace/questions` after a profile is saved.

## Exam drafts

Apply `004_exam_drafts.sql` after `001_workspace.sql` and `003_question_bank.sql`.
It stores private exam matrices and question snapshots. The versioned save RPC
rejects an out-of-date edit, so the editor can keep local changes for comparison.

## Teacher AI credentials

Apply `005_ai_credentials.sql` after `001_workspace.sql`. Configure
`AI_CREDENTIAL_ENCRYPTION_KEY` as a private, random 32-byte value encoded with
base64. Keep the same value on every web and worker instance and retain it for
key rotation; losing it makes stored teacher keys unreadable. Never prefix it
with `NEXT_PUBLIC_`. Set `LLAMA_API_BASE_URL` to the trusted HTTPS `/v1` base
of the self-hosted OpenAI-compatible Llama service when available. The app does
not accept teacher-supplied endpoint URLs. Each teacher provides their own API
key and selects a model returned by that provider's model catalog. Keys are
encrypted with AES-256-GCM and bound to the teacher and provider; authenticated
clients can read only the provider and selected model.

## Lesson generation and question imports

Apply `006_lesson_core.sql`, `007_lesson_queue.sql`, and
`008_question_import.sql` in that order after the preceding migrations. The
queue migrations use the Supabase `pgmq` extension. Migration 008 also creates
the private `question_sources` Storage bucket. Keep the Storage bucket private.
After `008`, apply `009_cancel_deleted_lesson_jobs.sql`. It releases reserved
quota when a lesson draft is deleted while its AI job is still active and
discards late worker results.
Apply `010_worker_table_grants.sql` after `009`. It gives the private service
role read access to the four tables used by the workers and quota check; RLS
bypass alone does not grant SQL table access.
Apply `011_exam_ai_suggestions.sql` after `010`. It adds the `exam_suggestion_jobs`
table, `teacher_exam_suggestions` queue, shared monthly AI quota calculation across
lesson and exam tools, draft-delete cancellation trigger, and bank approval RPCs.
Apply `012_document_exports.sql` after `011`. It creates the private
`exported_files` Storage bucket, `export_jobs` and `export_files` tables,
`teacher_document_exports` queue, signed download policies, and lesson delete
cancellation trigger.
Apply `013_exam_exports.sql` after `012`. It adds `enqueue_exam_export` with
server-side matrix, point, answer/rubric, and AI-approval checks, plus the
exam delete cancellation trigger.

The workers require `SUPABASE_SERVICE_ROLE_KEY` and
`AI_CREDENTIAL_ENCRYPTION_KEY` in their private environment. All worker scripts
load `.env.local` from the project root. Run
`npm run worker:lessons` in a persistent Node process, `npm run worker:exams`
in a persistent Node process for missing-cell AI suggestions, `npm run worker:exports`
in a persistent Node process for DOCX/PDF document exports, and
`npm run worker:imports` in a separate persistent process for DOCX/PDF
extraction. Never expose the service role key to the browser.

Set each teacher's monthly successful AI task limit explicitly. There is no
implicit default. First, find the UUID for the teacher account you are using
in Supabase's SQL Editor:

```sql
select u.id as teacher_uuid, u.email
from auth.users as u
join public.workspaces as w on w.owner_id = u.id
order by u.created_at desc;
```

Copy the `teacher_uuid` from the matching email. Replace
`TEACHER_AUTH_USER_UUID` below with that actual UUID before running the next
statement. The text `TEACHER_AUTH_USER_UUID` is only a placeholder and will
cause PostgreSQL error `22P02` if left unchanged. Choose a number for the test
account, for example `10`; it can be changed later.

```sql
insert into public.ai_quota_limits(owner_id, monthly_limit)
values ('TEACHER_AUTH_USER_UUID', TEACHER_MONTHLY_LIMIT)
on conflict (owner_id) do update set monthly_limit = excluded.monthly_limit;
```

The teacher enters an API key in `/workspace/ai-settings`, selects a provider
model, then requests an outline or full lesson in `/workspace/lessons`.
Self-hosted Llama requests require the trusted HTTPS `LLAMA_API_BASE_URL` on
the web server and worker. The teacher must review the generated lesson before
using it. Import accepts DOCX and text-layer PDFs; scan-only PDFs show a paste
fallback. Teachers review extracted questions before adding them to their bank.
