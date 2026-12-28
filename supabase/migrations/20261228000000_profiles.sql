-- One profile per account. The access rules live here, so a bug in the app cannot skip them.
create table public.profiles (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,100}$'),
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) <= 254),
  skills text[] not null default '{}' check (cardinality(skills) <= 100),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;

create policy "owner only" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

-- Visitors have no access to the table: RLS hides rows, not the email column, and a readable
-- table could be listed. This function skips RLS on purpose and gives two columns of one slug.
create function public.get_public_profile(p_slug text)
returns table (name text, skills text[])
language sql stable security definer set search_path = ''
as $$ select p.name, p.skills from public.profiles p where p.slug = p_slug $$;

revoke all on function public.get_public_profile(text) from public;
grant execute on function public.get_public_profile(text) to anon, authenticated;
