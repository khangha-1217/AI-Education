create table public.exam_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.workspaces(owner_id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  matrix jsonb not null default '[]'::jsonb check (jsonb_typeof(matrix) = 'array'),
  questions jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array'),
  version integer not null default 1 check (version > 0),
  updated_at timestamptz not null default now()
);

create index exam_drafts_owner_updated_idx on public.exam_drafts(owner_id, updated_at desc);
alter table public.exam_drafts enable row level security;
revoke all on public.exam_drafts from anon, authenticated;
grant select, insert, update, delete on public.exam_drafts to authenticated;
create policy exam_drafts_owner on public.exam_drafts for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create function public.save_exam_draft(
  p_id uuid, p_version integer, p_title text, p_matrix jsonb, p_questions jsonb
) returns public.exam_drafts
language plpgsql security invoker set search_path = public as $$
declare saved public.exam_drafts;
begin
  if p_id is null then
    insert into public.exam_drafts(owner_id, title, matrix, questions)
      values (auth.uid(), p_title, p_matrix, p_questions) returning * into saved;
  else
    update public.exam_drafts set title = p_title, matrix = p_matrix,
      questions = p_questions, version = version + 1, updated_at = now()
      where id = p_id and owner_id = auth.uid() and version = p_version
      returning * into saved;
  end if;
  return saved;
end;
$$;
revoke all on function public.save_exam_draft(uuid, integer, text, jsonb, jsonb) from public, anon;
grant execute on function public.save_exam_draft(uuid, integer, text, jsonb, jsonb) to authenticated;
