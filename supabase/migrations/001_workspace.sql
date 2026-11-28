create table public.workspaces (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(length(trim(display_name)) between 1 and 100),
 language text not null check(language in ('vi','en'))
);
alter table public.workspaces enable row level security;
revoke all on public.workspaces from anon, authenticated;
grant select, insert, update on public.workspaces to authenticated;
create policy workspace_owner on public.workspaces for all to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
