-- ============================================================
-- PASTY: profile settings (practice layout preference)
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- Safe to run twice. Run this BEFORE (or right after) uploading the new website files.
--
-- Everything else on the Profile page (name, school, year, WhatsApp numbers) is already allowed
-- by the existing column permissions, and the password change uses Supabase's own login system.
-- ============================================================

alter table public.profiles
  add column if not exists practice_layout text not null default 'single';

alter table public.profiles drop constraint if exists profiles_practice_layout_check;
alter table public.profiles
  add constraint profiles_practice_layout_check check (practice_layout in ('single', 'vertical'));

-- A student may change this one setting on their own row (the other column permissions stay as they are)
grant update (practice_layout) on public.profiles to authenticated;
