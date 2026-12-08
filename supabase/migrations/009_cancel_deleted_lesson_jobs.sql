-- Cancel active AI work in the same transaction that deletes its draft.
-- This releases reserved quota and makes any late worker result stale.
create function public.cancel_jobs_for_deleted_lesson_draft() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.lesson_jobs
    set status = 'failed', error_code = 'draft_deleted', lease_token = null,
      result = null, updated_at = now()
    where draft_id = old.id and owner_id = old.owner_id
      and status in ('queued', 'running');
  return old;
end;
$$;
revoke all on function public.cancel_jobs_for_deleted_lesson_draft() from public, anon, authenticated;

create trigger cancel_jobs_before_lesson_draft_delete
before delete on public.lesson_drafts
for each row execute function public.cancel_jobs_for_deleted_lesson_draft();

-- Repair active orphaned jobs from draft deletions before this migration.
update public.lesson_jobs
  set status = 'failed', error_code = 'draft_deleted', lease_token = null,
    result = null, updated_at = now()
  where draft_id is null and status in ('queued', 'running');
