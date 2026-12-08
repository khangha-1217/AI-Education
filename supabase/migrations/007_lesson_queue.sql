create extension if not exists pgmq;
select pgmq.create('teacher_lesson_jobs');

create function public.enqueue_lesson_job(
  p_draft_id uuid, p_request_id uuid, p_payload jsonb, p_provider text, p_model text
) returns public.lesson_jobs
language plpgsql security definer set search_path = public, pgmq as $$
declare
  owner uuid := auth.uid();
  existing public.lesson_jobs;
  created public.lesson_jobs;
  quota integer;
  reserved integer;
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
  select count(*) into reserved from public.lesson_jobs
    where owner_id = owner and period_start = date_trunc('month',now())::date
      and status in ('queued','running','succeeded');
  if reserved >= quota then raise exception 'quota_exceeded'; end if;
  insert into public.lesson_jobs(owner_id,draft_id,request_id,payload,provider,model)
    values (owner,p_draft_id,p_request_id,p_payload,p_provider,p_model)
    returning * into created;
  perform pgmq.send('teacher_lesson_jobs',jsonb_build_object('id',created.id));
  return created;
end;
$$;
revoke all on function public.enqueue_lesson_job(uuid,uuid,jsonb,text,text) from public, anon;
grant execute on function public.enqueue_lesson_job(uuid,uuid,jsonb,text,text) to authenticated;

create function public.retry_lesson_job(p_job_id uuid) returns public.lesson_jobs
language plpgsql security definer set search_path = public, pgmq as $$
declare
  owner uuid := auth.uid();
  current_job public.lesson_jobs;
  quota integer;
  reserved integer;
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
  select count(*) into reserved from public.lesson_jobs
    where owner_id = owner and period_start = date_trunc('month',now())::date
      and status in ('queued','running','succeeded');
  if reserved >= quota then raise exception 'quota_exceeded'; end if;
  update public.lesson_jobs set status = 'queued', error_code = null, lease_token = null,
    period_start = date_trunc('month',now())::date, updated_at = now()
    where id = p_job_id returning * into current_job;
  perform pgmq.send('teacher_lesson_jobs',jsonb_build_object('id',current_job.id));
  return current_job;
end;
$$;
revoke all on function public.retry_lesson_job(uuid) from public, anon;
grant execute on function public.retry_lesson_job(uuid) to authenticated;

create function public.claim_lesson_job()
returns table(job_id uuid,msg_id bigint,claim_token uuid,owner_id uuid,draft_id uuid,
  payload jsonb,provider text,model text)
language plpgsql security definer set search_path = public, pgmq as $$
declare
  message record;
  claimed public.lesson_jobs;
begin
  for message in select * from pgmq.read('teacher_lesson_jobs',180,1) loop
    select * into claimed from public.lesson_jobs
      where id = (message.message->>'id')::uuid for update;
    if not found or claimed.status in ('succeeded','failed') or claimed.draft_id is null then
      perform pgmq.archive('teacher_lesson_jobs',message.msg_id);
      continue;
    end if;
    update public.lesson_jobs set status = 'running', lease_token = gen_random_uuid(),
      attempts = attempts + 1, updated_at = now()
      where id = claimed.id returning * into claimed;
    job_id := claimed.id; msg_id := message.msg_id; claim_token := claimed.lease_token;
    owner_id := claimed.owner_id; draft_id := claimed.draft_id;
    payload := claimed.payload; provider := claimed.provider; model := claimed.model;
    return next;
  end loop;
end;
$$;
revoke all on function public.claim_lesson_job() from public, anon, authenticated;
grant execute on function public.claim_lesson_job() to service_role;

create function public.finish_lesson_job(
  p_job_id uuid,p_msg_id bigint,p_claim_token uuid,p_result jsonb,p_error_code text
) returns boolean
language plpgsql security definer set search_path = public, pgmq as $$
declare claimed public.lesson_jobs;
begin
  select * into claimed from public.lesson_jobs where id = p_job_id for update;
  if not found or claimed.status <> 'running' or claimed.lease_token <> p_claim_token then return false; end if;
  if p_error_code is null and jsonb_typeof(p_result) <> 'array' then raise exception 'invalid_result'; end if;
  if p_error_code is not null and p_error_code not in ('temporary','rate_limit','authentication','configuration','invalid_response')
    then raise exception 'invalid_error_code'; end if;
  update public.lesson_jobs set status = case when p_error_code is null then 'succeeded' else 'failed' end,
    error_code = p_error_code, result = p_result, lease_token = null, updated_at = now()
    where id = p_job_id;
  if p_error_code is null and claimed.draft_id is not null then
    update public.lesson_drafts set sections = p_result, version = version + 1, updated_at = now()
      where id = claimed.draft_id and owner_id = claimed.owner_id and version = 1;
  end if;
  perform pgmq.archive('teacher_lesson_jobs',p_msg_id);
  return true;
end;
$$;
revoke all on function public.finish_lesson_job(uuid,bigint,uuid,jsonb,text) from public, anon, authenticated;
grant execute on function public.finish_lesson_job(uuid,bigint,uuid,jsonb,text) to service_role;
