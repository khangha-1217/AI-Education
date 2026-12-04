create function public.valid_question_options(value jsonb) returns boolean
language sql immutable as $$
  select case when jsonb_typeof(value) = 'array' then
    jsonb_array_length(value) between 2 and 4
    and not exists (
      select 1 from jsonb_array_elements(value) as item(option_value)
      where jsonb_typeof(option_value) <> 'string'
        or length(trim(option_value #>> '{}')) not between 1 and 1000
    )
  else false end;
$$;

create table public.question_bank (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.workspaces(owner_id) on delete cascade,
  topic text not null check (length(trim(topic)) between 1 and 160),
  kind text not null check (kind in ('multiple_choice', 'essay')),
  difficulty text not null check (difficulty in ('recognition', 'comprehension', 'application', 'advanced_application')),
  prompt text not null check (length(trim(prompt)) between 1 and 10000),
  options jsonb,
  answer_index integer,
  grading_guide text,
  updated_at timestamptz not null default now(),
  check (
    (kind = 'multiple_choice' and options is not null and public.valid_question_options(options)
      and answer_index is not null and answer_index >= 0 and answer_index < jsonb_array_length(options)
      and grading_guide is null)
    or
    (kind = 'essay' and options is null and answer_index is null and grading_guide is not null
      and length(trim(grading_guide)) between 1 and 10000)
  )
);

create index question_bank_owner_updated_idx
  on public.question_bank(owner_id, updated_at desc);

alter table public.question_bank enable row level security;
revoke all on public.question_bank from anon, authenticated;
grant select, insert, update, delete on public.question_bank to authenticated;

create policy question_bank_owner on public.question_bank for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
