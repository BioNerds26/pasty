-- Stage 14: maintenance mode switch (Admin panel button)
-- Run once in the Supabase SQL Editor. Safe to run again.
--
-- One row (id = 1). Everyone (even logged-out visitors) may READ it, so the site can show the
-- maintenance page. Only admins may CHANGE it.

create table if not exists public.site_settings (
  id               int primary key default 1 check (id = 1),
  maintenance_mode boolean not null default false,
  updated_at       timestamptz not null default now()
);

insert into public.site_settings (id, maintenance_mode) values (1, false)
on conflict (id) do nothing;

alter table public.site_settings enable row level security;

drop policy if exists "site_settings read" on public.site_settings;
create policy "site_settings read" on public.site_settings
  for select to anon, authenticated using (true);

drop policy if exists "site_settings admin update" on public.site_settings;
create policy "site_settings admin update" on public.site_settings
  for update to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;
