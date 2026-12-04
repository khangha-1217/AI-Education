create table public.site_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.site_admins enable row level security;
create policy "admins can see own role" on public.site_admins
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.site_admins to anon, authenticated;

create table public.publications (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('resource', 'guide')),
  language text not null check (language in ('vi', 'en')),
  title text not null check (length(trim(title)) between 1 and 160),
  body text not null default '',
  file_path text unique,
  file_name text,
  published boolean not null default false,
  updated_at timestamptz not null default now(),
  check (file_path is null or kind = 'resource'),
  check ((file_path is null) = (file_name is null))
);
alter table public.publications enable row level security;
grant select on public.publications to anon, authenticated;
grant insert, update, delete on public.publications to authenticated;
create policy "published content is public" on public.publications
  for select to anon, authenticated
  using (
    published or exists (
      select 1 from public.site_admins
      where user_id = (select auth.uid())
    )
  );
create policy "admins create content" on public.publications
  for insert to authenticated
  with check (exists (select 1 from public.site_admins where user_id = (select auth.uid())));
create policy "admins edit content" on public.publications
  for update to authenticated
  using (exists (select 1 from public.site_admins where user_id = (select auth.uid())))
  with check (exists (select 1 from public.site_admins where user_id = (select auth.uid())));
create policy "admins delete content" on public.publications
  for delete to authenticated
  using (exists (select 1 from public.site_admins where user_id = (select auth.uid())));

insert into storage.buckets (id, name, public, file_size_limit)
values ('publications', 'publications', false, 10485760)
on conflict (id) do nothing;
create policy "admins upload publications" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'publications'
    and exists (select 1 from public.site_admins where user_id = (select auth.uid()))
  );
create policy "admins remove publication files" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'publications'
    and exists (select 1 from public.site_admins where user_id = (select auth.uid()))
  );
create policy "published publication files are readable" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'publications'
    and exists (
      select 1 from public.publications
      where file_path = name and published
    )
  );
