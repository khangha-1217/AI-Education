create table public.question_sources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.workspaces(owner_id) on delete cascade,
  filename text not null check (length(trim(filename)) between 1 and 255),
  kind text not null check (kind in ('docx','pdf')),
  file_size integer not null check (file_size between 1 and 10485760),
  file_path text not null unique,
  status text not null default 'uploading' check (status in ('uploading','ready')),
  created_at timestamptz not null default now()
);
create index question_sources_owner_created_idx on public.question_sources(owner_id,created_at desc);
alter table public.question_sources enable row level security;
revoke all on public.question_sources from anon, authenticated;
grant select, insert, delete on public.question_sources to authenticated;
create policy question_sources_owner on public.question_sources for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values ('question_sources','question_sources',false,10485760,
    array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
  on conflict (id) do nothing;
create policy "teacher uploads own question source" on storage.objects for insert to authenticated
  with check (bucket_id = 'question_sources' and exists (
    select 1 from public.question_sources where file_path = name
      and owner_id = (select auth.uid()) and status = 'uploading'));
create policy "teacher reads own question source" on storage.objects for select to authenticated
  using (bucket_id = 'question_sources' and exists (
    select 1 from public.question_sources where file_path = name and owner_id = (select auth.uid())));
create policy "teacher removes own question source" on storage.objects for delete to authenticated
  using (bucket_id = 'question_sources' and (storage.foldername(name))[1] = (select auth.uid())::text);

create function public.mark_question_source_ready(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.question_sources set status = 'ready'
    where id = p_id and owner_id = auth.uid() and status = 'uploading';
  return found;
end;
$$;
revoke all on function public.mark_question_source_ready(uuid) from public, anon;
grant execute on function public.mark_question_source_ready(uuid) to authenticated;

create table public.question_import_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.workspaces(owner_id) on delete cascade,
  source_id uuid unique references public.question_sources(id) on delete set null,
  status text not null default 'queued' check (status in ('queued','running','succeeded','failed','reviewed')),
  error_code text,
  candidates jsonb,
  flags jsonb,
  lease_token uuid,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index question_import_jobs_owner_created_idx on public.question_import_jobs(owner_id,created_at desc);
alter table public.question_import_jobs enable row level security;
revoke all on public.question_import_jobs from anon, authenticated;
grant select on public.question_import_jobs to authenticated;
create policy question_import_jobs_owner on public.question_import_jobs for select to authenticated
  using (owner_id = (select auth.uid()));

select pgmq.create('teacher_question_imports');
create function public.enqueue_question_import(p_source_id uuid) returns public.question_import_jobs
language plpgsql security definer set search_path = public, pgmq as $$
declare owner uuid := auth.uid(); existing public.question_import_jobs;
begin
  if owner is null then raise exception 'unauthorized'; end if;
  perform 1 from public.question_sources where id = p_source_id and owner_id = owner and status = 'ready' for update;
  if not found then raise exception 'source_missing'; end if;
  select * into existing from public.question_import_jobs where source_id = p_source_id for update;
  if found then return existing; end if;
  insert into public.question_import_jobs(owner_id,source_id) values(owner,p_source_id) returning * into existing;
  perform pgmq.send('teacher_question_imports',jsonb_build_object('id',existing.id));
  return existing;
end;
$$;
revoke all on function public.enqueue_question_import(uuid) from public, anon;
grant execute on function public.enqueue_question_import(uuid) to authenticated;

create function public.retry_question_import(p_job_id uuid) returns public.question_import_jobs
language plpgsql security definer set search_path = public, pgmq as $$
declare current_job public.question_import_jobs;
begin
  if auth.uid() is null then raise exception 'unauthorized'; end if;
  select * into current_job from public.question_import_jobs
    where id = p_job_id and owner_id = auth.uid() for update;
  if not found then raise exception 'job_missing'; end if;
  if current_job.status <> 'failed' or coalesce(current_job.error_code,'') not in ('temporary', 'processing')
    or current_job.source_id is null then raise exception 'not_retryable'; end if;
  update public.question_import_jobs set status = 'queued', error_code = null,
    lease_token = null, updated_at = now() where id = p_job_id returning * into current_job;
  perform pgmq.send('teacher_question_imports',jsonb_build_object('id',p_job_id));
  return current_job;
end;
$$;
revoke all on function public.retry_question_import(uuid) from public, anon;
grant execute on function public.retry_question_import(uuid) to authenticated;

create function public.claim_question_import()
returns table(job_id uuid,msg_id bigint,claim_token uuid,owner_id uuid,source_id uuid)
language plpgsql security definer set search_path = public, pgmq as $$
declare message record; claimed public.question_import_jobs;
begin
  for message in select * from pgmq.read('teacher_question_imports',180,1) loop
    select * into claimed from public.question_import_jobs
      where id = (message.message->>'id')::uuid for update;
    if not found or claimed.source_id is null or claimed.status in ('succeeded','failed','reviewed') then
      perform pgmq.archive('teacher_question_imports',message.msg_id);
      continue;
    end if;
    update public.question_import_jobs set status = 'running', lease_token = gen_random_uuid(),
      attempts = attempts + 1, updated_at = now() where id = claimed.id returning * into claimed;
    job_id := claimed.id; msg_id := message.msg_id; claim_token := claimed.lease_token;
    owner_id := claimed.owner_id; source_id := claimed.source_id;
    return next;
  end loop;
end;
$$;
revoke all on function public.claim_question_import() from public, anon, authenticated;
grant execute on function public.claim_question_import() to service_role;

create function public.finish_question_import(
  p_job_id uuid,p_msg_id bigint,p_claim_token uuid,p_candidates jsonb,p_flags jsonb,p_error_code text
) returns boolean
language plpgsql security definer set search_path = public, pgmq as $$
declare claimed public.question_import_jobs;
begin
  select * into claimed from public.question_import_jobs where id = p_job_id for update;
  if not found or claimed.status <> 'running' or claimed.lease_token <> p_claim_token then return false; end if;
  if claimed.source_id is null then
    update public.question_import_jobs set status='failed',error_code='source_deleted',lease_token=null,updated_at=now()
      where id=p_job_id;
  elsif p_error_code is null then
    if jsonb_typeof(p_candidates) <> 'array' or jsonb_typeof(p_flags) <> 'object' then raise exception 'invalid_result'; end if;
    update public.question_import_jobs set status='succeeded',candidates=p_candidates,flags=p_flags,
      error_code=null,lease_token=null,updated_at=now() where id=p_job_id;
  else
    update public.question_import_jobs set status='failed',error_code=p_error_code,
      lease_token=null,updated_at=now() where id=p_job_id;
  end if;
  perform pgmq.archive('teacher_question_imports',p_msg_id);
  return true;
end;
$$;
revoke all on function public.finish_question_import(uuid,bigint,uuid,jsonb,jsonb,text) from public, anon, authenticated;
grant execute on function public.finish_question_import(uuid,bigint,uuid,jsonb,jsonb,text) to service_role;

create function public.confirm_question_import(p_job_id uuid,p_questions jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare owner uuid := auth.uid(); current_job public.question_import_jobs; item jsonb; saved integer := 0;
begin
  if owner is null then raise exception 'unauthorized'; end if;
  select * into current_job from public.question_import_jobs where id = p_job_id and owner_id = owner for update;
  if not found then raise exception 'job_missing'; end if;
  if current_job.status = 'reviewed' then return 0; end if;
  if current_job.status <> 'succeeded' or jsonb_typeof(p_questions) <> 'array'
    or jsonb_array_length(p_questions) > 100 then raise exception 'invalid_review'; end if;
  for item in select * from jsonb_array_elements(p_questions) loop
    insert into public.question_bank(owner_id,topic,kind,difficulty,prompt,options,answer_index,grading_guide)
      values (owner,item->>'topic',item->>'kind',item->>'difficulty',item->>'prompt',
        nullif(item->'options','null'::jsonb),(item->>'answer_index')::integer,item->>'grading_guide');
    saved := saved + 1;
  end loop;
  update public.question_import_jobs set status='reviewed',updated_at=now() where id=p_job_id;
  return saved;
end;
$$;
revoke all on function public.confirm_question_import(uuid,jsonb) from public, anon;
grant execute on function public.confirm_question_import(uuid,jsonb) to authenticated;

create function public.set_pasted_question_candidates(p_job_id uuid,p_candidates jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or jsonb_typeof(p_candidates) <> 'array'
    or jsonb_array_length(p_candidates) not between 1 and 100 then raise exception 'invalid_candidates'; end if;
  update public.question_import_jobs set status='succeeded', candidates=p_candidates,
    flags=jsonb_build_object('pasted',true,'hasImages',false,'hasFormula',false,'scanned',true),
    error_code=null,updated_at=now()
    where id=p_job_id and owner_id=auth.uid() and source_id is not null
      and status='failed' and error_code in ('scan','no_questions');
  return found;
end;
$$;
revoke all on function public.set_pasted_question_candidates(uuid,jsonb) from public, anon;
grant execute on function public.set_pasted_question_candidates(uuid,jsonb) to authenticated;
