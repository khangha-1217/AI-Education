create table public.ai_credentials (
  owner_id uuid not null references public.workspaces(owner_id) on delete cascade,
  provider text not null check (provider in ('openai', 'google', 'anthropic', 'meta', 'xai', 'deepseek', 'llama')),
  model text not null check (length(trim(model)) between 1 and 160),
  encrypted_key text not null check (length(encrypted_key) between 40 and 20000),
  updated_at timestamptz not null default now(),
  primary key (owner_id, provider)
);

alter table public.ai_credentials enable row level security;
revoke all on public.ai_credentials from anon, authenticated;
grant select (owner_id, provider, model, updated_at) on public.ai_credentials to authenticated;
grant insert (owner_id, provider, model, encrypted_key, updated_at) on public.ai_credentials to authenticated;
grant update (model, encrypted_key, updated_at) on public.ai_credentials to authenticated;
grant delete on public.ai_credentials to authenticated;
create policy ai_credentials_owner on public.ai_credentials for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create function public.save_ai_credential(p_provider text, p_model text, p_encrypted_key text)
returns void language plpgsql security invoker set search_path = public as $$
begin
  update public.ai_credentials
    set model = p_model, encrypted_key = p_encrypted_key, updated_at = now()
    where owner_id = auth.uid() and provider = p_provider;
  if not found then
    begin
      insert into public.ai_credentials(owner_id,provider,model,encrypted_key)
        values (auth.uid(),p_provider,p_model,p_encrypted_key);
    exception when unique_violation then
      update public.ai_credentials
        set model = p_model, encrypted_key = p_encrypted_key, updated_at = now()
        where owner_id = auth.uid() and provider = p_provider;
    end;
  end if;
end;
$$;
revoke all on function public.save_ai_credential(text,text,text) from public, anon;
grant execute on function public.save_ai_credential(text,text,text) to authenticated;
