-- ============================================================
-- PASTY Phase 2: parent codes + automatic parent/student linking
-- Run once in Supabase -> SQL Editor. Safe to run twice.
-- Requires the original schema (profiles, subscriptions, parent_student_links...)
-- ============================================================

-- 1. The code a student shares with a parent is called parent_code
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'student_code'
  ) then
    alter table public.profiles rename column student_code to parent_code;
  end if;
end $$;

-- 2. Signup trigger: creates the profile + free subscription,
--    and links a parent to their child when a valid code is supplied.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  requested_role text := new.raw_user_meta_data->>'role';
  final_role     user_role;
  child_code     text := upper(trim(coalesce(new.raw_user_meta_data->>'child_code', '')));
  child_id       uuid;
begin
  -- never allow 'admin' from the signup form
  final_role := case when requested_role = 'parent' then 'parent'::user_role
                     else 'student'::user_role end;

  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    final_role
  );

  insert into public.subscriptions (user_id, tier, status)
  values (new.id, 'free', 'active');

  if final_role = 'parent' then
    select id into child_id
    from public.profiles
    where parent_code = child_code and role = 'student';

    if child_id is null then
      -- aborts the signup; the app shows "student code not found"
      raise exception 'INVALID_PARENT_CODE';
    end if;

    insert into public.parent_student_links (parent_id, student_id, status, accepted_at)
    values (new.id, child_id, 'active', now());
  end if;

  return new;
end $$;

-- 3. (Re)apply the column lock from the Phase 1 security fix:
--    users can edit only these profile fields, never role or parent_code.
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, curriculum, target_grade, exam_date, timezone)
  on public.profiles to authenticated;
