-- ============================================================
-- PASTY Stage 10 · Part 1: referral codes + welcome challenge (database side)
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- Safe to run twice. Run upgrade5.sql and board-part2.sql first (you already have).
--
-- What this does, in plain English:
--   1. Adds three new columns to profiles: referral_code, referred_by, has_completed_challenge.
--   2. Adds a function the website calls to give a student their personal referral code
--      (and, at signup, to record who invited them).
--   3. Adds a function the website calls when a student finishes the 5-minute challenge.
--
-- What this does NOT do:
--   - It does not touch handle_new_user() (the signup trigger stays exactly as board-part2.sql made it).
--   - It does not change or re-create any existing function, policy or trigger.
--   - It does not give students permission to edit the new columns. Only the two functions below can.
-- ============================================================

-- ------------------------------------------------------------
-- 1. New columns on profiles
-- ------------------------------------------------------------
alter table public.profiles
  add column if not exists referral_code            text,
  add column if not exists referred_by              text,
  add column if not exists has_completed_challenge  boolean not null default false;

-- Every referral code must be different. "Khaled1626" and "khaled1626" count as the same code.
-- (Empty/NULL codes are allowed many times, so students who have no code yet are fine.)
create unique index if not exists profiles_referral_code_lower_key
  on public.profiles (lower(referral_code));

-- IMPORTANT: there is deliberately NO "grant update" here.
-- board-part2.sql gave students UPDATE on a fixed list of columns only, so these three new columns
-- are automatically read-only for students. A student cannot give themselves a code,
-- change who invited them, or mark the challenge as done by calling the API by hand.

-- ------------------------------------------------------------
-- 2. set_my_referral(): create my personal code, and (once) record who invited me
--
--    The website calls it like this:
--       supabase.rpc('set_my_referral', { p_referred_by: 'khaled1626' })   -- with an invite code
--       supabase.rpc('set_my_referral')                                    -- without one
--
--    It returns:  { "referral_code": "...", "referred_by": "..." or null, "referral_valid": true / false / null }
--      referral_valid = true  -> the invite code was accepted (saved now, or already saved before)
--      referral_valid = false -> an invite code was given but could not be used
--                                (unknown code, your own code, or you already have an inviter)
--      referral_valid = null  -> no invite code was given, nothing to check
-- ------------------------------------------------------------
create or replace function public.set_my_referral(p_referred_by text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid        uuid := auth.uid();
  my_name    text;
  my_code    text;
  my_ref     text;
  base       text;
  candidate  text;
  tries      integer := 0;
  wanted     text := nullif(lower(trim(coalesce(p_referred_by, ''))), '');
  owner_code text;
  valid      boolean := null;
begin
  if uid is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;

  -- Lock my own row so two quick calls cannot both create a code
  select full_name, referral_code, referred_by
    into my_name, my_code, my_ref
    from public.profiles
   where id = uid
   for update;

  if not found then
    raise exception 'Profile not found.';
  end if;

  -- (a) Give me a personal code if I do not have one yet:
  --     first word of my name, lowercase, English letters only ("pasty" if there are none) + 4 random digits.
  if my_code is null or trim(my_code) = '' then
    base := lower(regexp_replace(split_part(trim(coalesce(my_name, '')), ' ', 1), '[^a-zA-Z]', '', 'g'));
    if base = '' then
      base := 'pasty';
    end if;

    loop
      tries := tries + 1;
      candidate := base || lpad(floor(random() * 10000)::integer::text, 4, '0');
      begin
        update public.profiles set referral_code = candidate where id = uid;
        my_code := candidate;
        exit;
      exception when unique_violation then
        -- somebody already has this code: try another one (up to 10 times)
        if tries >= 10 then
          raise exception 'Could not create a referral code right now. Please try again.';
        end if;
      end;
    end loop;
  end if;

  -- (b) Record who invited me, but only once, and only for a real code that is not my own.
  if wanted is not null then
    if my_ref is not null then
      valid := (lower(my_ref) = wanted);   -- already have an inviter: only "true" if it is the same code
    else
      select referral_code
        into owner_code
        from public.profiles
       where lower(referral_code) = wanted
         and id <> uid
       limit 1;

      if owner_code is not null and lower(owner_code) <> lower(my_code) then
        update public.profiles set referred_by = owner_code where id = uid;
        my_ref := owner_code;
        valid := true;
      else
        valid := false;
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'referral_code',  my_code,
    'referred_by',    my_ref,
    'referral_valid', valid
  );
end $$;

revoke all on function public.set_my_referral(text) from public, anon;
grant execute on function public.set_my_referral(text) to authenticated;

-- ------------------------------------------------------------
-- 3. complete_challenge(): "I finished the 5-minute challenge"
--    Changes only MY OWN row (the logged-in user), never anybody else's.
-- ------------------------------------------------------------
create or replace function public.complete_challenge()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;

  update public.profiles
     set has_completed_challenge = true
   where id = auth.uid();
end $$;

revoke all on function public.complete_challenge() from public, anon;
grant execute on function public.complete_challenge() to authenticated;

-- ------------------------------------------------------------
-- 4. HOW TO TEST THE LOCK (optional, nothing is saved)
--    Replace every STUDENT_UUID with a normal student's id (Table Editor -> profiles -> id),
--    remove the two dashes at the start of each line of ONE test, select all and Run.
--    Test A, B and C should each give an error ("permission denied for table profiles"):
--    that means the columns are locked. Test D should work and show a code.
--    Each test ends with "rollback", so nothing is changed.
-- ------------------------------------------------------------

-- Test A: a student cannot write their own referral code
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- update public.profiles set referral_code = 'free-money' where id = 'STUDENT_UUID';
-- rollback;

-- Test B: a student cannot change who invited them
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- update public.profiles set referred_by = 'someone1234' where id = 'STUDENT_UUID';
-- rollback;

-- Test C: a student cannot mark the challenge as done by hand
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- update public.profiles set has_completed_challenge = true where id = 'STUDENT_UUID';
-- rollback;

-- Test D: the two functions DO work for a student (this is how the website will use them)
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.set_my_referral();          -- shows { referral_code: "name1234", referred_by: null, referral_valid: null }
-- select public.complete_challenge();
-- rollback;
