-- ============================================================
-- PASTY: new signup fields (username, WhatsApp numbers, school, year)
-- Removes the parent_code idea.
-- Run once in Supabase -> SQL Editor. Safe to run twice.
-- ============================================================

-- 1. Remove parent_code, add the new profile fields
alter table public.profiles drop column if exists parent_code;

alter table public.profiles
  add column if not exists username    text,
  add column if not exists phone       text,
  add column if not exists parent_phone text,
  add column if not exists school      text,
  add column if not exists school_year text;

-- usernames are unique (case-insensitive) and limited to a-z 0-9 _ .
create unique index if not exists uq_profiles_username on public.profiles (lower(username));

alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles
  add constraint profiles_username_format check (username is null or username ~ '^[a-z0-9_.]{3,20}$');

-- 2. Signup trigger: every new account is a student, with the form fields saved
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, role, full_name, username, phone, parent_phone, school, school_year)
  values (
    new.id,
    'student',
    coalesce(nullif(trim(meta->>'full_name'), ''), split_part(new.email, '@', 1)),
    lower(nullif(trim(meta->>'username'), '')),
    nullif(trim(meta->>'phone'), ''),
    nullif(trim(meta->>'parent_phone'), ''),
    nullif(trim(meta->>'school'), ''),
    nullif(trim(meta->>'school_year'), '')
  );

  insert into public.subscriptions (user_id, tier, status)
  values (new.id, 'free', 'active');

  return new;
end $$;

-- 3. Which profile fields a user may edit themselves (never role or username)
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, curriculum, target_grade, exam_date, timezone,
              phone, parent_phone, school, school_year)
  on public.profiles to authenticated;
