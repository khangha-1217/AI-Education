# AI Education

An AI-assisted workspace for teachers to prepare lesson plans, build exam drafts, manage a personal question bank, and browse teaching resources. Teachers review and edit AI output before using it.

The interface supports Vietnamese and English. UI text lives in [`locales/vi.properties`](locales/vi.properties) and [`locales/en.properties`](locales/en.properties).

## Features

- Create lesson plan outlines or full lesson drafts with a selected AI provider and model.
- Edit, save, and export lesson plans to Word (`.docx`) or PDF via queued background rendering and private signed links; AI generation is queued with per-teacher monthly limits.
- Store each teacher's own AI credentials encrypted on the server.
- Import questions from DOCX and text-based PDF files, review the extracted questions, then add selected items to a private question bank.
- Build exam matrices from saved questions, request AI suggestions for missing cells in an independent output language, review and approve suggestions before using them or optionally saving them to the bank, edit exam drafts, verify matrix readiness, and export separate exam and answer-key/rubric files (DOCX/PDF).
- Browse public resources and guides; administrators can publish and manage content.
- Sign in with email or Google OAuth.

AI tools require each teacher to configure their own supported provider key. The application provides no API quota by default; an administrator configures each teacher's monthly limit.

## Tech stack

- Next.js 16 App Router, React 19, and TypeScript
- CSS Modules and CSS custom properties for the shared design system
- Supabase Auth, PostgreSQL, Row Level Security, Storage, and `pgmq`
- Node.js workers for lesson generation, exam matrix AI suggestions, and question extraction
- Mammoth, PDF.js, and JSZip for document processing

## Quick start

### Requirements

- Node.js compatible with the versions declared by the project dependencies
- npm
- A Supabase project for authentication and persistent features

### Install

```bash
git clone <repository-url>
cd <repository-directory>
npm install
```

Copy `.env.example` to `.env.local`, then configure at least:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>
APP_ORIGIN=http://localhost:3000
```

Keep secrets in `.env.local`; never commit them or expose service role keys through `NEXT_PUBLIC_` variables. Additional settings for AI and workers are described below.

### Configure Supabase

Run the SQL migrations in order in the target Supabase project, following [`supabase/README.md`](supabase/README.md). The later features depend on earlier schema migrations. Configure Supabase email confirmation and Google OAuth if those sign-in methods are needed, including the app callback URL at `/auth/callback`.

To use AI lesson generation or document imports:

1. Set a private, random 32-byte `AI_CREDENTIAL_ENCRYPTION_KEY` encoded as base64. Keep it stable across the web app and workers; losing it makes stored teacher keys unreadable.
2. Set `SUPABASE_SERVICE_ROLE_KEY` for the private worker processes only.
3. Apply migrations `006` through `013` as documented. The queue uses the Supabase `pgmq` extension.
4. Add a per-teacher row to `ai_quota_limits`; no monthly limit is created automatically. SQL examples are in `supabase/README.md`.
5. Optionally set `LLAMA_API_BASE_URL` to a trusted HTTPS `/v1` endpoint for a self-hosted OpenAI-compatible Llama service.

Teachers add their own provider keys from `/workspace/ai-settings`. Never put provider keys or service role credentials in source code, tickets, or chat.

### Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Keep the browser on `localhost` throughout sign-in and testing; switching between `localhost` and `127.0.0.1` can break OAuth and session cookies.

For background features, start workers in separate terminals:

```bash
npm run worker:lessons
npm run worker:exams
npm run worker:exports
npm run worker:imports
```

Workers load `.env.local` from the repository root. Run only the workers needed for the feature you are testing.

## Using the app

1. Create an account with email or continue with Google, then complete the workspace profile.
2. Configure an AI provider key and choose an available model in AI settings when using lesson generation.
3. Create an outline or full lesson draft, then review, edit, and save its content.
4. Import a DOCX or text-based PDF from the question bank, review extracted questions, and select which ones to save.
5. Build an exam matrix from questions in your bank and save the exam draft.
6. Browse resources from the public library. Administrators can manage publications at `/library/admin`.

Scanned PDFs without a text layer cannot be extracted automatically; the import flow provides a text-paste fallback. Generated educational content should be reviewed by the teacher before use.

## Project structure

```text
app/                    Next.js routes, pages, UI components, and styles
  auth/                 Email and Google sign-in
  library/              Public resources and admin publishing
  workspace/            Teacher tools: lessons, questions, exams, AI settings
  ui/                   Shared form, action, notice, and surface primitives
lib/                    Supabase clients and domain logic
locales/                Vietnamese and English UI message catalogs
scripts/                Background workers and properties loader
supabase/migrations/    Database schema, policies, and queue migrations
tests/                  Unit, integration, and browser regression tests
```

For interface changes, use `design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md` as the visual source of truth. See [`locales/README.md`](locales/README.md) for editing UI text.

## Development commands

```bash
npm run typecheck       # TypeScript checks
npm run test:ui         # UI and domain test suite
npm run build           # Production build
npm run start           # Serve the production build
```

Some browser checks require a running application and Chrome. See the test files for their optional environment flags.

## Contributing

Before changing the app, read [`AGENTS.md`](AGENTS.md) and [`CODING_STANDARDS.md`](CODING_STANDARDS.md). Preserve existing behavior and API contracts, follow the design system for UI work, and keep database changes in ordered migrations. Include a clear description of the change and the checks you ran with your pull request.

For UI text, update both locale files with identical keys and matching placeholders. See [`locales/README.md`](locales/README.md).

## License

No license file is currently included. Until a license is added, all rights are reserved by the copyright holder; contact the project owner before redistributing or reusing this repository.
