-- AI missing-cell suggestions for exam matrices, shared monthly AI quota, and review state.

create table public.exam_suggestion_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.workspaces(owner_id) on delete cascade,
  draft_id uuid references public.exam_drafts(id) on delete set null,
  draft_version integer not null check (draft_version > 0),
  request_id uuid not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  provider text not null check (provider in ('openai','google','anthropic','meta','xai','deepseek','llama')),
  model text not null check (length(trim(model)) between 1 and 160),
  prompt_version integer not null default 1 check (prompt_version > 0),
  output_schema_version integer not null default 1 check (output_schema_version > 0),
  status text not null default 'queued' check (status in ('queued','running','succeeded','failed')),
  error_code text,
  result jsonb,
  review jsonb not null default '{"appliedIds":[],"discardedIds":[],"savedIds":{}}'::jsonb check (jsonb_typeof(review) = 'object'),
  period_start date not null default date_trunc('month', now())::date,
  lease_token uuid,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, request_id)
);

create index exam_suggestion_jobs_owner_created_idx
  on public.exam_suggestion_jobs(owner_id, created_at desc);
create index exam_suggestion_jobs_quota_idx
  on public.exam_suggestion_jobs(owner_id, period_start, status);

alter table public.exam_suggestion_jobs enable row level security;
revoke all on public.exam_suggestion_jobs from anon, authenticated;
grant select on public.exam_suggestion_jobs to authenticated;

create policy exam_suggestion_jobs_owner on public.exam_suggestion_jobs
  for select to authenticated
  using (owner_id = (select auth.uid()));

select pgmq.create('teacher_exam_suggestions');

create function public.reserved_ai_quota(p_owner uuid) returns integer
language sql stable security definer set search_path = public as $$
  select (
    (select count(*)::integer from public.lesson_jobs
      where owner_id = p_owner
        and period_start = date_trunc('month', now())::date
        and status in ('queued', 'running', 'succeeded'))
    +
    (select count(*)::integer from public.exam_suggestion_jobs
      where owner_id = p_owner
        and period_start = date_trunc('month', now())::date
        and status in ('queued', 'running', 'succeeded'))
  );
$$;
revoke all on function public.reserved_ai_quota(uuid) from public, anon, authenticated;

-- Update lesson job RPCs so monthly AI quota is shared across lesson and exam tools.
create or replace function public.enqueue_lesson_job(
  p_draft_id uuid, p_request_id uuid, p_payload jsonb, p_provider text, p_model text
) returns public.lesson_jobs
language plpgsql security definer set search_path = public, pgmq as $$
declare
  owner uuid := auth.uid();
  existing public.lesson_jobs;
  created public.lesson_jobs;
  quota integer;
begin
  if owner is null then raise exception 'unauthorized'; end if;
  if p_request_id is null or jsonb_typeof(p_payload) <> 'object' then raise exception 'invalid_request'; end if;
  perform 1 from public.workspaces where owner_id = owner for update;
  if not found then raise exception 'workspace_missing'; end if;
  select * into existing from public.lesson_jobs
    where owner_id = owner and request_id = p_request_id for update;
  if found then
    if existing.draft_id is not distinct from p_draft_id and existing.payload = p_payload
      and existing.provider = p_provider and existing.model = p_model then return existing; end if;
    raise exception 'request_conflict';
  end if;
  if not exists(select 1 from public.lesson_drafts where id = p_draft_id and owner_id = owner)
    then raise exception 'draft_missing'; end if;
  if not exists(select 1 from public.ai_credentials
    where owner_id = owner and provider = p_provider and model = p_model)
    then raise exception 'credential_missing'; end if;
  select monthly_limit into quota from public.ai_quota_limits where owner_id = owner;
  if quota is null then raise exception 'quota_unconfigured'; end if;
  if public.reserved_ai_quota(owner) >= quota then raise exception 'quota_exceeded'; end if;
  insert into public.lesson_jobs(owner_id,draft_id,request_id,payload,provider,model)
    values (owner,p_draft_id,p_request_id,p_payload,p_provider,p_model)
    returning * into created;
  perform pgmq.send('teacher_lesson_jobs',jsonb_build_object('id',created.id));
  return created;
end;
$$;

create or replace function public.retry_lesson_job(p_job_id uuid) returns public.lesson_jobs
language plpgsql security definer set search_path = public, pgmq as $$
declare
  owner uuid := auth.uid();
  current_job public.lesson_jobs;
  quota integer;
begin
  if owner is null then raise exception 'unauthorized'; end if;
  perform 1 from public.workspaces where owner_id = owner for update;
  select * into current_job from public.lesson_jobs
    where id = p_job_id and owner_id = owner for update;
  if not found then raise exception 'job_missing'; end if;
  if current_job.status <> 'failed' or coalesce(current_job.error_code,'') not in ('temporary','rate_limit')
    then raise exception 'not_retryable'; end if;
  if current_job.draft_id is null then raise exception 'draft_missing'; end if;
  select monthly_limit into quota from public.ai_quota_limits where owner_id = owner;
  if quota is null then raise exception 'quota_unconfigured'; end if;
  if public.reserved_ai_quota(owner) >= quota then raise exception 'quota_exceeded'; end if;
  update public.lesson_jobs set status = 'queued', error_code = null, lease_token = null,
    period_start = date_trunc('month',now())::date, updated_at = now()
    where id = p_job_id returning * into current_job;
  perform pgmq.send('teacher_lesson_jobs',jsonb_build_object('id',current_job.id));
  return current_job;
end;
$$;

create function public.enqueue_exam_suggestion_job(
  p_draft_id uuid,
  p_request_id uuid,
  p_payload jsonb,
  p_provider text,
  p_model text,
  p_prompt_version integer default 1,
  p_output_schema_version integer default 1
) returns public.exam_suggestion_jobs
language plpgsql security definer set search_path = public, pgmq as $$
declare
  owner uuid := auth.uid();
  existing public.exam_suggestion_jobs;
  created public.exam_suggestion_jobs;
  draft_row public.exam_drafts;
  quota integer;
begin
  if owner is null then raise exception 'unauthorized'; end if;
  if p_request_id is null or jsonb_typeof(p_payload) <> 'object'
    or p_prompt_version is null or p_prompt_version < 1
    or p_output_schema_version is null or p_output_schema_version < 1 then
    raise exception 'invalid_request';
  end if;
  perform 1 from public.workspaces where owner_id = owner for update;
  if not found then raise exception 'workspace_missing'; end if;
  select * into existing from public.exam_suggestion_jobs
    where owner_id = owner and request_id = p_request_id for update;
  if found then
    if existing.draft_id is not distinct from p_draft_id
      and existing.payload = p_payload
      and existing.provider = p_provider
      and existing.model = p_model
      and existing.prompt_version = p_prompt_version
      and existing.output_schema_version = p_output_schema_version then
      return existing;
    end if;
    raise exception 'request_conflict';
  end if;
  select * into draft_row from public.exam_drafts
    where id = p_draft_id and owner_id = owner for update;
  if not found then raise exception 'draft_missing'; end if;
  if not exists(select 1 from public.ai_credentials
    where owner_id = owner and provider = p_provider and model = p_model) then
    raise exception 'credential_missing';
  end if;
  select monthly_limit into quota from public.ai_quota_limits where owner_id = owner;
  if quota is null then raise exception 'quota_unconfigured'; end if;
  if public.reserved_ai_quota(owner) >= quota then raise exception 'quota_exceeded'; end if;
  insert into public.exam_suggestion_jobs(
    owner_id, draft_id, draft_version, request_id, payload, provider, model, prompt_version, output_schema_version
  ) values (
    owner, p_draft_id, draft_row.version, p_request_id, p_payload, p_provider, p_model, p_prompt_version, p_output_schema_version
  ) returning * into created;
  perform pgmq.send('teacher_exam_suggestions', jsonb_build_object('id', created.id));
  return created;
end;
$$;
revoke all on function public.enqueue_exam_suggestion_job(uuid,uuid,jsonb,text,text,integer,integer) from public, anon;
grant execute on function public.enqueue_exam_suggestion_job(uuid,uuid,jsonb,text,text,integer,integer) to authenticated;

create function public.retry_exam_suggestion_job(p_job_id uuid) returns public.exam_suggestion_jobs
language plpgsql security definer set search_path = public, pgmq as $$
declare
  owner uuid := auth.uid();
  current_job public.exam_suggestion_jobs;
  quota integer;
begin
  if owner is null then raise exception 'unauthorized'; end if;
  perform 1 from public.workspaces where owner_id = owner for update;
  select * into current_job from public.exam_suggestion_jobs
    where id = p_job_id and owner_id = owner for update;
  if not found then raise exception 'job_missing'; end if;
  if current_job.status <> 'failed' or coalesce(current_job.error_code, '') not in ('temporary', 'rate_limit') then
    raise exception 'not_retryable';
  end if;
  if current_job.draft_id is null
    or not exists(select 1 from public.exam_drafts where id = current_job.draft_id and owner_id = owner) then
    raise exception 'draft_missing';
  end if;
  select monthly_limit into quota from public.ai_quota_limits where owner_id = owner;
  if quota is null then raise exception 'quota_unconfigured'; end if;
  if public.reserved_ai_quota(owner) >= quota then raise exception 'quota_exceeded'; end if;
  update public.exam_suggestion_jobs
    set status = 'queued', error_code = null, lease_token = null,
      period_start = date_trunc('month', now())::date, updated_at = now()
    where id = p_job_id returning * into current_job;
  perform pgmq.send('teacher_exam_suggestions', jsonb_build_object('id', current_job.id));
  return current_job;
end;
$$;
revoke all on function public.retry_exam_suggestion_job(uuid) from public, anon;
grant execute on function public.retry_exam_suggestion_job(uuid) to authenticated;

create function public.claim_exam_suggestion_job()
returns table(
  job_id uuid,
  msg_id bigint,
  claim_token uuid,
  owner_id uuid,
  draft_id uuid,
  draft_version integer,
  payload jsonb,
  provider text,
  model text,
  prompt_version integer,
  output_schema_version integer
)
language plpgsql security definer set search_path = public, pgmq as $$
declare
  message record;
  claimed public.exam_suggestion_jobs;
begin
  for message in select * from pgmq.read('teacher_exam_suggestions', 180, 1) loop
    select * into claimed from public.exam_suggestion_jobs
      where id = (message.message->>'id')::uuid for update;
    if not found or claimed.status in ('succeeded', 'failed') or claimed.draft_id is null then
      perform pgmq.archive('teacher_exam_suggestions', message.msg_id);
      continue;
    end if;
    update public.exam_suggestion_jobs
      set status = 'running', lease_token = gen_random_uuid(),
        attempts = attempts + 1, updated_at = now()
      where id = claimed.id returning * into claimed;
    job_id := claimed.id;
    msg_id := message.msg_id;
    claim_token := claimed.lease_token;
    owner_id := claimed.owner_id;
    draft_id := claimed.draft_id;
    draft_version := claimed.draft_version;
    payload := claimed.payload;
    provider := claimed.provider;
    model := claimed.model;
    prompt_version := claimed.prompt_version;
    output_schema_version := claimed.output_schema_version;
    return next;
  end loop;
end;
$$;
revoke all on function public.claim_exam_suggestion_job() from public, anon, authenticated;
grant execute on function public.claim_exam_suggestion_job() to service_role;

create function public.finish_exam_suggestion_job(
  p_job_id uuid, p_msg_id bigint, p_claim_token uuid, p_result jsonb, p_error_code text
) returns boolean
language plpgsql security definer set search_path = public, pgmq as $$
declare
  claimed public.exam_suggestion_jobs;
begin
  select * into claimed from public.exam_suggestion_jobs where id = p_job_id for update;
  if not found or claimed.status <> 'running' or claimed.lease_token <> p_claim_token then
    return false;
  end if;
  if p_error_code is null and jsonb_typeof(p_result) <> 'array' then
    raise exception 'invalid_result';
  end if;
  if p_error_code is not null and p_error_code not in ('temporary','rate_limit','authentication','configuration','invalid_response') then
    raise exception 'invalid_error_code';
  end if;
  update public.exam_suggestion_jobs
    set status = case when p_error_code is null then 'succeeded' else 'failed' end,
      error_code = p_error_code,
      result = p_result,
      lease_token = null,
      updated_at = now()
    where id = p_job_id;
  perform pgmq.archive('teacher_exam_suggestions', p_msg_id);
  return true;
end;
$$;
revoke all on function public.finish_exam_suggestion_job(uuid,bigint,uuid,jsonb,text) from public, anon, authenticated;
grant execute on function public.finish_exam_suggestion_job(uuid,bigint,uuid,jsonb,text) to service_role;

create function public.cancel_jobs_for_deleted_exam_draft() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.exam_suggestion_jobs
    set status = 'failed', error_code = 'draft_deleted', lease_token = null,
      result = null, updated_at = now()
    where draft_id = old.id and owner_id = old.owner_id
      and status in ('queued', 'running');
  return old;
end;
$$;
revoke all on function public.cancel_jobs_for_deleted_exam_draft() from public, anon, authenticated;

create trigger cancel_jobs_before_exam_draft_delete
before delete on public.exam_drafts
for each row execute function public.cancel_jobs_for_deleted_exam_draft();

create function public.save_approved_exam_suggestions_to_bank(
  p_job_id uuid,
  p_questions jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  owner uuid := auth.uid();
  current_job public.exam_suggestion_jobs;
  item jsonb;
  sug_id text;
  saved_map jsonb;
  discarded jsonb;
  inserted_id uuid;
begin
  if owner is null then raise exception 'unauthorized'; end if;
  select * into current_job from public.exam_suggestion_jobs
    where id = p_job_id and owner_id = owner for update;
  if not found then raise exception 'job_missing'; end if;
  if current_job.status <> 'succeeded' or jsonb_typeof(current_job.result) <> 'array' then
    raise exception 'job_not_succeeded';
  end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) not between 1 and 50 then
    raise exception 'invalid_suggestions';
  end if;
  saved_map := coalesce(current_job.review->'savedIds', '{}'::jsonb);
  discarded := coalesce(current_job.review->'discardedIds', '[]'::jsonb);
  for item in select * from jsonb_array_elements(p_questions) loop
    if jsonb_typeof(item) <> 'object' or coalesce((item->>'approved')::boolean, false) is not true then
      raise exception 'unapproved_suggestion';
    end if;
    sug_id := item->>'suggestion_id';
    if sug_id is null or not exists (
      select 1 from jsonb_array_elements(current_job.result) as candidate
      where candidate->>'id' = sug_id
    ) then
      raise exception 'invalid_suggestions';
    end if;
    if discarded @> to_jsonb(sug_id) or (saved_map ? sug_id) then
      raise exception 'invalid_suggestions';
    end if;
    insert into public.question_bank(owner_id, topic, kind, difficulty, prompt, options, answer_index, grading_guide)
      values (
        owner,
        item->>'topic',
        item->>'kind',
        item->>'difficulty',
        item->>'prompt',
        nullif(item->'options', 'null'::jsonb),
        (item->>'answer_index')::integer,
        item->>'grading_guide'
      )
      returning id into inserted_id;
    saved_map := saved_map || jsonb_build_object(sug_id, inserted_id::text);
  end loop;
  update public.exam_suggestion_jobs
    set review = jsonb_set(coalesce(review, '{}'::jsonb), '{savedIds}', saved_map, true),
      updated_at = now()
    where id = p_job_id;
  return saved_map;
end;
$$;
revoke all on function public.save_approved_exam_suggestions_to_bank(uuid, jsonb) from public, anon;
grant execute on function public.save_approved_exam_suggestions_to_bank(uuid, jsonb) to authenticated;

create function public.update_exam_suggestion_review(
  p_job_id uuid,
  p_applied_ids jsonb,
  p_discarded_ids jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  owner uuid := auth.uid();
  current_job public.exam_suggestion_jobs;
  next_review jsonb;
begin
  if owner is null then raise exception 'unauthorized'; end if;
  if jsonb_typeof(p_applied_ids) <> 'array' or jsonb_typeof(p_discarded_ids) <> 'array' then
    raise exception 'invalid_review';
  end if;
  select * into current_job from public.exam_suggestion_jobs
    where id = p_job_id and owner_id = owner for update;
  if not found then raise exception 'job_missing'; end if;
  if current_job.status <> 'succeeded' then raise exception 'job_not_succeeded'; end if;
  next_review := jsonb_build_object(
    'appliedIds', p_applied_ids,
    'discardedIds', p_discarded_ids,
    'savedIds', coalesce(current_job.review->'savedIds', '{}'::jsonb)
  );
  update public.exam_suggestion_jobs
    set review = next_review, updated_at = now()
    where id = p_job_id;
  return next_review;
end;
$$;
revoke all on function public.update_exam_suggestion_review(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.update_exam_suggestion_review(uuid, jsonb, jsonb) to authenticated;
