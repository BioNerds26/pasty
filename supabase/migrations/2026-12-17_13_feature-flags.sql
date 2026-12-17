-- Stage 15: one switch per feature that is still being tested.
-- Run once in the Supabase SQL Editor. Safe to run again.
--
-- Three states, and a new feature starts at 'admins':
--   off      nobody sees it, admins included
--   admins   only an admin sees it, so it can be tried on the real site
--   everyone every student sees it
--
-- Everyone may READ the table: the site has to know what to show. Only an admin may CHANGE it.
-- The site also runs without this table: each feature declares itself in src/features/defs/ and
-- starts at 'admins', so a feature is never switched on by a missing row.

create table if not exists public.feature_flags (
  key         text primary key,
  name        text not null,
  description text not null default '',
  state       text not null default 'admins' check (state in ('off', 'admins', 'everyone')),
  updated_at  timestamptz not null default now()
);

alter table public.feature_flags enable row level security;

drop policy if exists "feature_flags read" on public.feature_flags;
create policy "feature_flags read" on public.feature_flags
  for select to anon, authenticated using (true);

drop policy if exists "feature_flags admin insert" on public.feature_flags;
create policy "feature_flags admin insert" on public.feature_flags
  for insert to authenticated with check (public.is_admin(auth.uid()));

drop policy if exists "feature_flags admin update" on public.feature_flags;
create policy "feature_flags admin update" on public.feature_flags
  for update to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

grant select on public.feature_flags to anon, authenticated;
grant insert, update on public.feature_flags to authenticated;

-- The first entry. A later feature is one more row here; the admin page lists whatever it finds.
insert into public.feature_flags (key, name, description, state) values
  (
    'enzyme_lab',
    'Virtual lab: enzyme and temperature',
    'The Paper 6 experiment on one screen: the student sets the temperature, taps the instruments to read them, meets a reading that does not fit and builds the table and the graph from his own numbers.',
    'admins'
  )
on conflict (key) do nothing;
