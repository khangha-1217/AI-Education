-- The worker's service_role bypasses RLS but still needs SQL table privileges.
-- Grant only the reads used by the lesson and import workers.
grant usage on schema public to service_role;
grant select on public.ai_credentials to service_role;
grant select on public.lesson_templates to service_role;
grant select on public.question_sources to service_role;
grant select on public.ai_quota_limits to service_role;
