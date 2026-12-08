-- Exam export enqueue RPC with server-side matrix/answer/AI-approval checks and draft-delete trigger.

create function public.enqueue_exam_export(
  p_draft_id uuid,
  p_draft_version integer,
  p_format text,
  p_request_id uuid,
  p_language text default 'vi'
) returns public.export_jobs
language plpgsql security definer set search_path = public, pgmq as $$
declare
  owner uuid := auth.uid();
  existing public.export_jobs;
  created public.export_jobs;
  draft_row public.exam_drafts;
  cell_item jsonb;
  cell_idx integer := 0;
  q_item jsonb;
  q_count integer;
  q_points numeric;
  target_total numeric := 0;
  actual_total numeric := 0;
  snapshot jsonb;
begin
  if owner is null then raise exception 'unauthorized'; end if;
  if p_draft_id is null or p_draft_version is null or p_draft_version < 1
    or p_format not in ('docx', 'pdf') or p_language not in ('vi', 'en') or p_request_id is null then
    raise exception 'invalid_request';
  end if;

  perform 1 from public.workspaces where owner_id = owner for update;
  if not found then raise exception 'workspace_missing'; end if;

  select * into existing from public.export_jobs
    where owner_id = owner and request_id = p_request_id for update;
  if found then
    if existing.target_kind = 'exam'
      and existing.target_id is not distinct from p_draft_id
      and existing.target_version = p_draft_version
      and existing.format = p_format
      and coalesce(existing.payload->>'language', 'vi') = p_language then
      return existing;
    end if;
    raise exception 'request_conflict';
  end if;

  select * into draft_row from public.exam_drafts
    where id = p_draft_id and owner_id = owner for update;
  if not found then raise exception 'draft_missing'; end if;
  if draft_row.version <> p_draft_version then raise exception 'version_conflict'; end if;

  if jsonb_typeof(draft_row.matrix) <> 'array' or jsonb_array_length(draft_row.matrix) = 0
    or jsonb_typeof(draft_row.questions) <> 'array' or jsonb_array_length(draft_row.questions) = 0 then
    raise exception 'exam_not_ready';
  end if;

  for cell_item in select * from jsonb_array_elements(draft_row.matrix) loop
    select count(*)::integer, coalesce(sum((item->>'points')::numeric), 0)
      into q_count, q_points
      from jsonb_array_elements(draft_row.questions) as item
      where (item->>'cell')::integer = cell_idx
        and lower(trim(coalesce(item->>'topic', ''))) = lower(trim(coalesce(cell_item->>'topic', '')))
        and item->>'kind' = cell_item->>'kind'
        and item->>'difficulty' = cell_item->>'difficulty';

    if q_count <> (cell_item->>'count')::integer
      or abs(round(q_points, 2) - round((cell_item->>'points')::numeric, 2)) > 0.01 then
      raise exception 'exam_not_ready';
    end if;
    target_total := target_total + (cell_item->>'points')::numeric;
    cell_idx := cell_idx + 1;
  end loop;

  for q_item in select * from jsonb_array_elements(draft_row.questions) loop
    if (q_item->>'cell')::integer < 0 or (q_item->>'cell')::integer >= cell_idx then
      raise exception 'exam_not_ready';
    end if;
    if length(trim(coalesce(q_item->>'prompt', ''))) = 0 then
      raise exception 'exam_not_ready';
    end if;
    if (q_item->>'points')::numeric <= 0 then
      raise exception 'exam_not_ready';
    end if;
    if coalesce(q_item->>'source', 'bank') = 'ai'
      and coalesce((q_item->>'ai_approved')::boolean, false) is not true then
      raise exception 'exam_not_ready';
    end if;
    if q_item->>'kind' = 'multiple_choice' then
      if not public.valid_question_options(q_item->'options')
        or q_item->'answer_index' is null
        or (q_item->>'answer_index')::integer < 0
        or (q_item->>'answer_index')::integer >= jsonb_array_length(q_item->'options') then
        raise exception 'exam_not_ready';
      end if;
    elsif q_item->>'kind' = 'essay' then
      if length(trim(coalesce(q_item->>'grading_guide', ''))) = 0 then
        raise exception 'exam_not_ready';
      end if;
    else
      raise exception 'exam_not_ready';
    end if;
    actual_total := actual_total + (q_item->>'points')::numeric;
  end loop;

  if abs(round(actual_total, 2) - round(target_total, 2)) > 0.01 then
    raise exception 'exam_not_ready';
  end if;

  snapshot := jsonb_build_object(
    'title', draft_row.title,
    'matrix', draft_row.matrix,
    'questions', draft_row.questions,
    'version', draft_row.version,
    'language', p_language
  );

  insert into public.export_jobs(
    owner_id, target_kind, target_id, target_version, format, request_id, payload
  ) values (
    owner, 'exam', draft_row.id, draft_row.version, p_format, p_request_id, snapshot
  ) returning * into created;

  perform pgmq.send('teacher_document_exports', jsonb_build_object('id', created.id));
  return created;
end;
$$;
revoke all on function public.enqueue_exam_export(uuid, integer, text, uuid, text) from public, anon;
grant execute on function public.enqueue_exam_export(uuid, integer, text, uuid, text) to authenticated;

create function public.cancel_export_jobs_for_deleted_exam_draft() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.export_jobs
    set status = 'failed', error_code = 'draft_deleted', target_id = null,
      lease_token = null, updated_at = now()
    where target_kind = 'exam'
      and target_id = old.id
      and owner_id = old.owner_id
      and status in ('queued', 'running');
  update public.export_files
    set target_id = null
    where target_kind = 'exam'
      and target_id = old.id
      and owner_id = old.owner_id;
  return old;
end;
$$;
revoke all on function public.cancel_export_jobs_for_deleted_exam_draft() from public, anon, authenticated;

create trigger cancel_export_jobs_before_exam_draft_delete
before delete on public.exam_drafts
for each row execute function public.cancel_export_jobs_for_deleted_exam_draft();
