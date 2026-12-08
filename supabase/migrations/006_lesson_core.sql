create table public.lesson_templates (
  code text primary key,
  mode text not null check (mode in ('outline', 'full')),
  source text not null,
  version integer not null check (version > 0),
  sections jsonb not null check (jsonb_typeof(sections) = 'array')
);

insert into public.lesson_templates(code,mode,source,version,sections) values
  ('outline-v1','outline','Teacher-editable lesson outline template',1,
   '[{"key":"objectives","vi":"Mục tiêu","en":"Objectives"},{"key":"flow","vi":"Tiến trình","en":"Lesson flow"},{"key":"review","vi":"Đánh giá","en":"Review"}]'),
  ('full-thcs-5512-v1','full','Công văn 5512/BGDĐT-GDTrH (2020), kế hoạch giáo dục của giáo viên; subject review required',1,
   '[{"key":"objectives","vi":"Mục tiêu","en":"Objectives"},{"key":"preparation","vi":"Chuẩn bị","en":"Preparation"},{"key":"activities","vi":"Hoạt động dạy học","en":"Teaching activities"},{"key":"practice","vi":"Luyện tập","en":"Practice"},{"key":"application","vi":"Vận dụng","en":"Application"}]');

revoke all on public.lesson_templates from anon, authenticated;
grant select on public.lesson_templates to authenticated;

create table public.lesson_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.workspaces(owner_id) on delete cascade,
  mode text not null check (mode in ('outline','full')),
  subject text not null check (length(trim(subject)) between 1 and 160),
  grade text not null check (length(trim(grade)) between 1 and 80),
  topic text not null check (length(trim(topic)) between 1 and 300),
  periods integer not null check (periods between 1 and 30),
  objectives text not null check (length(trim(objectives)) between 1 and 10000),
  output_language text not null check (output_language in ('vi','en')),
  template_code text not null references public.lesson_templates(code),
  template_version integer not null check (template_version > 0),
  sections jsonb not null default '[]'::jsonb check (jsonb_typeof(sections) = 'array'),
  version integer not null default 1 check (version > 0),
  updated_at timestamptz not null default now()
);
create index lesson_drafts_owner_updated_idx on public.lesson_drafts(owner_id,updated_at desc);
alter table public.lesson_drafts enable row level security;
revoke all on public.lesson_drafts from anon, authenticated;
grant select, insert, update, delete on public.lesson_drafts to authenticated;
create policy lesson_drafts_owner on public.lesson_drafts for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create table public.ai_quota_limits (
  owner_id uuid primary key references public.workspaces(owner_id) on delete cascade,
  monthly_limit integer not null check (monthly_limit between 0 and 100000)
);
alter table public.ai_quota_limits enable row level security;
revoke all on public.ai_quota_limits from anon, authenticated;
grant select on public.ai_quota_limits to authenticated;
create policy ai_quota_owner on public.ai_quota_limits for select to authenticated
  using (owner_id = (select auth.uid()));

create table public.lesson_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.workspaces(owner_id) on delete cascade,
  draft_id uuid references public.lesson_drafts(id) on delete set null,
  request_id uuid not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  provider text not null check (provider in ('openai','google','anthropic','meta','xai','deepseek','llama')),
  model text not null check (length(trim(model)) between 1 and 160),
  prompt_version integer not null default 1,
  output_schema_version integer not null default 1,
  status text not null default 'queued' check (status in ('queued','running','succeeded','failed')),
  error_code text,
  result jsonb,
  period_start date not null default date_trunc('month',now())::date,
  lease_token uuid,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id,request_id)
);
create index lesson_jobs_owner_created_idx on public.lesson_jobs(owner_id,created_at desc);
create index lesson_jobs_quota_idx on public.lesson_jobs(owner_id,period_start,status);
alter table public.lesson_jobs enable row level security;
revoke all on public.lesson_jobs from anon, authenticated;
grant select on public.lesson_jobs to authenticated;
create policy lesson_jobs_owner on public.lesson_jobs for select to authenticated
  using (owner_id = (select auth.uid()));

create function public.save_lesson_draft(
  p_id uuid, p_version integer, p_sections jsonb
) returns public.lesson_drafts
language plpgsql security invoker set search_path = public as $$
declare saved public.lesson_drafts;
begin
  if jsonb_typeof(p_sections) <> 'array' then raise exception 'invalid_sections'; end if;
  update public.lesson_drafts set sections = p_sections, version = version + 1, updated_at = now()
    where id = p_id and owner_id = auth.uid() and version = p_version
    returning * into saved;
  return saved;
end;
$$;
revoke all on function public.save_lesson_draft(uuid,integer,jsonb) from public, anon;
grant execute on function public.save_lesson_draft(uuid,integer,jsonb) to authenticated;
