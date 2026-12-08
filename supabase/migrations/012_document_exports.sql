-- Private document export queue, generated files, and signed download access.

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values (
  'exported_files',
  'exported_files',
  false,
  10485760,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do nothing;

create table public.export_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.workspaces(owner_id) on delete cascade,
  target_kind text not null check (target_kind in ('lesson', 'exam')),
  target_id uuid,
  target_version integer not null check (target_version > 0),
  format text not null check (format in ('docx', 'pdf')),
  request_id uuid not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed')),
  error_code text,
  lease_token uuid,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, request_id)
);

create index export_jobs_owner_target_idx
  on public.export_jobs(owner_id, target_kind, target_id, created_at desc);

alter table public.export_jobs enable row level security;
revoke all on public.export_jobs from anon, authenticated;
grant select on public.export_jobs to authenticated;

create policy export_jobs_owner on public.export_jobs
  for select to authenticated
  using (owner_id = (select auth.uid()));

create table public.export_files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.workspaces(owner_id) on delete cascade,
  job_id uuid not null references public.export_jobs(id) on delete cascade,
  target_kind text not null check (target_kind in ('lesson', 'exam')),
  target_id uuid,
  target_version integer not null check (target_version > 0),
  role text not null default 'document' check (role in ('document', 'answer_key')),
  format text not null check (format in ('docx', 'pdf')),
  filename text not null check (length(trim(filename)) between 1 and 255),
  file_path text not null unique,
  file_size integer not null check (file_size between 1 and 10485760),
  created_at timestamptz not null default now()
);

create index export_files_owner_target_idx
  on public.export_files(owner_id, target_kind, target_id, created_at desc);

alter table public.export_files enable row level security;
revoke all on public.export_files from anon, authenticated;
grant select, delete on public.export_files to authenticated;

create policy export_files_owner on public.export_files
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "teacher reads own exported file" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'exported_files'
    and exists (
      select 1 from public.export_files
      where file_path = name and owner_id = (select auth.uid())
    )
  );

create policy "teacher deletes own exported file" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'exported_files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

select pgmq.create('teacher_document_exports');

create function public.enqueue_lesson_export(
  p_draft_id uuid,
  p_draft_version integer,
  p_format text,
  p_request_id uuid
) returns public.export_jobs
language plpgsql security definer set search_path = public, pgmq as $$
declare
  owner uuid := auth.uid();
  existing public.export_jobs;
  created public.export_jobs;
  draft_row public.lesson_drafts;
  template_row public.lesson_templates;
  snapshot jsonb;
begin
  if owner is null then raise exception 'unauthorized'; end if;
  if p_draft_id is null or p_draft_version is null or p_draft_version < 1
    or p_format not in ('docx', 'pdf') or p_request_id is null then
    raise exception 'invalid_request';
  end if;

  perform 1 from public.workspaces where owner_id = owner for update;
  if not found then raise exception 'workspace_missing'; end if;

  select * into existing from public.export_jobs
    where owner_id = owner and request_id = p_request_id for update;
  if found then
    if existing.target_kind = 'lesson'
      and existing.target_id is not distinct from p_draft_id
      and existing.target_version = p_draft_version
      and existing.format = p_format then
      return existing;
    end if;
    raise exception 'request_conflict';
  end if;

  select * into draft_row from public.lesson_drafts
    where id = p_draft_id and owner_id = owner for update;
  if not found then raise exception 'draft_missing'; end if;
  if draft_row.version <> p_draft_version then raise exception 'version_conflict'; end if;
  if jsonb_typeof(draft_row.sections) <> 'array' or jsonb_array_length(draft_row.sections) = 0 then
    raise exception 'empty_draft';
  end if;

  select * into template_row from public.lesson_templates
    where code = draft_row.template_code;
  if not found then raise exception 'template_missing'; end if;

  snapshot := jsonb_build_object(
    'mode', draft_row.mode,
    'subject', draft_row.subject,
    'grade', draft_row.grade,
    'topic', draft_row.topic,
    'periods', draft_row.periods,
    'objectives', draft_row.objectives,
    'outputLanguage', draft_row.output_language,
    'templateCode', draft_row.template_code,
    'templateVersion', draft_row.template_version,
    'templateSource', template_row.source,
    'sections', draft_row.sections,
    'version', draft_row.version
  );

  insert into public.export_jobs(
    owner_id, target_kind, target_id, target_version, format, request_id, payload
  ) values (
    owner, 'lesson', draft_row.id, draft_row.version, p_format, p_request_id, snapshot
  ) returning * into created;

  perform pgmq.send('teacher_document_exports', jsonb_build_object('id', created.id));
  return created;
end;
$$;
revoke all on function public.enqueue_lesson_export(uuid, integer, text, uuid) from public, anon;
grant execute on function public.enqueue_lesson_export(uuid, integer, text, uuid) to authenticated;

create function public.retry_export_job(p_job_id uuid) returns public.export_jobs
language plpgsql security definer set search_path = public, pgmq as $$
declare
  owner uuid := auth.uid();
  current_job public.export_jobs;
begin
  if owner is null then raise exception 'unauthorized'; end if;
  perform 1 from public.workspaces where owner_id = owner for update;
  select * into current_job from public.export_jobs
    where id = p_job_id and owner_id = owner for update;
  if not found then raise exception 'job_missing'; end if;
  if current_job.status <> 'failed' or coalesce(current_job.error_code, '') <> 'temporary' then
    raise exception 'not_retryable';
  end if;
  if current_job.target_id is null then raise exception 'draft_missing'; end if;
  if current_job.target_kind = 'lesson' and not exists (
    select 1 from public.lesson_drafts where id = current_job.target_id and owner_id = owner
  ) then
    raise exception 'draft_missing';
  end if;
  if current_job.target_kind = 'exam' and not exists (
    select 1 from public.exam_drafts where id = current_job.target_id and owner_id = owner
  ) then
    raise exception 'draft_missing';
  end if;
  update public.export_jobs
    set status = 'queued', error_code = null, lease_token = null, updated_at = now()
    where id = p_job_id returning * into current_job;
  perform pgmq.send('teacher_document_exports', jsonb_build_object('id', current_job.id));
  return current_job;
end;
$$;
revoke all on function public.retry_export_job(uuid) from public, anon;
grant execute on function public.retry_export_job(uuid) to authenticated;

create function public.claim_export_job()
returns table(
  job_id uuid,
  msg_id bigint,
  claim_token uuid,
  owner_id uuid,
  target_kind text,
  target_id uuid,
  target_version integer,
  format text,
  payload jsonb
)
language plpgsql security definer set search_path = public, pgmq as $$
declare
  message record;
  claimed public.export_jobs;
begin
  for message in select * from pgmq.read('teacher_document_exports', 180, 1) loop
    select * into claimed from public.export_jobs
      where id = (message.message->>'id')::uuid for update;
    if not found or claimed.status in ('succeeded', 'failed') or claimed.target_id is null then
      perform pgmq.archive('teacher_document_exports', message.msg_id);
      continue;
    end if;
    update public.export_jobs
      set status = 'running', lease_token = gen_random_uuid(),
        attempts = attempts + 1, updated_at = now()
      where id = claimed.id returning * into claimed;
    job_id := claimed.id;
    msg_id := message.msg_id;
    claim_token := claimed.lease_token;
    owner_id := claimed.owner_id;
    target_kind := claimed.target_kind;
    target_id := claimed.target_id;
    target_version := claimed.target_version;
    format := claimed.format;
    payload := claimed.payload;
    return next;
  end loop;
end;
$$;
revoke all on function public.claim_export_job() from public, anon, authenticated;
grant execute on function public.claim_export_job() to service_role;

create function public.finish_export_job(
  p_job_id uuid,
  p_msg_id bigint,
  p_claim_token uuid,
  p_files jsonb,
  p_error_code text
) returns boolean
language plpgsql security definer set search_path = public, pgmq as $$
declare
  claimed public.export_jobs;
  file_item jsonb;
  target_exists boolean;
begin
  select * into claimed from public.export_jobs where id = p_job_id for update;
  if not found or claimed.status <> 'running' or claimed.lease_token <> p_claim_token then
    return false;
  end if;

  if claimed.target_id is null then
    target_exists := false;
  elsif claimed.target_kind = 'lesson' then
    select exists(
      select 1 from public.lesson_drafts where id = claimed.target_id and owner_id = claimed.owner_id
    ) into target_exists;
  else
    select exists(
      select 1 from public.exam_drafts where id = claimed.target_id and owner_id = claimed.owner_id
    ) into target_exists;
  end if;

  if not target_exists then
    update public.export_jobs
      set status = 'failed', error_code = 'draft_deleted', target_id = null,
        lease_token = null, updated_at = now()
      where id = p_job_id;
    perform pgmq.archive('teacher_document_exports', p_msg_id);
    return false;
  end if;

  if p_error_code is null then
    if jsonb_typeof(p_files) <> 'array' or jsonb_array_length(p_files) not between 1 and 2 then
      raise exception 'invalid_files';
    end if;
    for file_item in select * from jsonb_array_elements(p_files) loop
      insert into public.export_files(
        owner_id, job_id, target_kind, target_id, target_version, role, format, filename, file_path, file_size
      ) values (
        claimed.owner_id,
        claimed.id,
        claimed.target_kind,
        claimed.target_id,
        claimed.target_version,
        coalesce(nullif(file_item->>'role', ''), 'document'),
        claimed.format,
        file_item->>'filename',
        file_item->>'file_path',
        (file_item->>'file_size')::integer
      );
    end loop;
    update public.export_jobs
      set status = 'succeeded', error_code = null, lease_token = null, updated_at = now()
      where id = p_job_id;
  else
    if p_error_code not in ('temporary', 'configuration', 'invalid_input') then
      raise exception 'invalid_error_code';
    end if;
    update public.export_jobs
      set status = 'failed', error_code = p_error_code, lease_token = null, updated_at = now()
      where id = p_job_id;
  end if;

  perform pgmq.archive('teacher_document_exports', p_msg_id);
  return true;
end;
$$;
revoke all on function public.finish_export_job(uuid, bigint, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.finish_export_job(uuid, bigint, uuid, jsonb, text) to service_role;

create function public.cancel_export_jobs_for_deleted_lesson_draft() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.export_jobs
    set status = 'failed', error_code = 'draft_deleted', target_id = null,
      lease_token = null, updated_at = now()
    where target_kind = 'lesson'
      and target_id = old.id
      and owner_id = old.owner_id
      and status in ('queued', 'running');
  update public.export_files
    set target_id = null
    where target_kind = 'lesson'
      and target_id = old.id
      and owner_id = old.owner_id;
  return old;
end;
$$;
revoke all on function public.cancel_export_jobs_for_deleted_lesson_draft() from public, anon, authenticated;

create trigger cancel_export_jobs_before_lesson_draft_delete
before delete on public.lesson_drafts
for each row execute function public.cancel_export_jobs_for_deleted_lesson_draft();
