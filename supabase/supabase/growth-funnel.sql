-- ============================================================
-- PASTY: growth funnel migration (referral codes, 5-minute challenge, guest practice)
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- Safe to run twice. (If a "destructive operations" box appears, click Run query. It is expected.)
-- Run it BEFORE (or right after) uploading the new website files.
--
-- What it does
--   1. profiles gets three new columns: referral_code, referred_by, has_completed_challenge
--   2. every new signup automatically gets a personal referral code like "khaled1626"
--      (and existing students get one too)
--   3. everyone who already has an account is marked as "challenge done", so only NEW students
--      see the welcome / 5-minute challenge screen
--   4. visitors who are not logged in (guests) may read ONLY the Chapter 1 trial questions
-- ============================================================

-- ------------------------------------------------------------
-- 1. NEW PROFILE COLUMNS
--    (The existing students are marked as "done" only the first time this runs.)
-- ------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'has_completed_challenge'
  ) then
    alter table public.profiles add column has_completed_challenge boolean not null default false;
    -- everyone who signed up before this update skips the welcome challenge
    update public.profiles set has_completed_challenge = true;
  end if;
end $$;

alter table public.profiles add column if not exists referral_code text unique;
alter table public.profiles add column if not exists referred_by   text;

-- ------------------------------------------------------------
-- 2. REFERRAL CODE GENERATOR
--    "Khaled Ahmed" -> khaled + 4 random digits -> khaled1626
--    Spaces, digits and non-English letters are dropped. No English letters at all -> "pasty1626".
--    If the code is taken it tries again (and uses 6 digits if it keeps colliding).
-- ------------------------------------------------------------
create or replace function public.generate_referral_code(p_name text)
returns text language plpgsql volatile set search_path = public as $$
declare
  first_word text;
  base       text;
  candidate  text;
  tries      integer := 0;
begin
  first_word := split_part(trim(coalesce(p_name, '')), ' ', 1);
  base := left(regexp_replace(lower(first_word), '[^a-z]', '', 'g'), 12);
  if base is null or base = '' then
    base := 'pasty';
  end if;

  loop
    tries := tries + 1;
    if tries <= 15 then
      candidate := base || lpad(floor(random() * 10000)::int::text, 4, '0');
    else
      candidate := base || lpad(floor(random() * 1000000)::int::text, 6, '0');
    end if;
    exit when not exists (select 1 from public.profiles where lower(referral_code) = candidate);
    if tries >= 40 then
      raise exception 'Could not create a referral code';
    end if;
  end loop;

  return candidate;
end $$;

-- ------------------------------------------------------------
-- 3. SIGNUP TRIGGER (same as before, plus referral_code and referred_by)
-- ------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta     jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  chosen   text  := nullif(trim(meta->>'board'), '');
  fname    text  := coalesce(nullif(trim(meta->>'full_name'), ''), split_part(new.email, '@', 1));
  referrer text  := left(regexp_replace(lower(coalesce(meta->>'referred_by', '')), '[^a-z0-9]', '', 'g'), 30);
begin
  if chosen is null or chosen not in ('cambridge_0610', 'edexcel_4bi1') then
    raise exception 'Please choose your exam board (Cambridge 0610 or Edexcel 4BI1).';
  end if;

  insert into public.profiles
    (id, role, full_name, username, phone, parent_phone, school, school_year, board,
     referral_code, referred_by, has_completed_challenge)
  values (
    new.id,
    'student',
    fname,
    lower(nullif(trim(meta->>'username'), '')),
    nullif(trim(meta->>'phone'), ''),
    nullif(trim(meta->>'parent_phone'), ''),
    nullif(trim(meta->>'school'), ''),
    nullif(trim(meta->>'school_year'), ''),
    chosen::curriculum_board,
    public.generate_referral_code(fname),
    nullif(referrer, ''),
    false
  );

  insert into public.subscriptions (user_id, tier, status)
  values (new.id, 'free', 'active');

  return new;
end $$;

-- Give every existing student a referral code too
do $$
declare r record;
begin
  for r in select id, full_name from public.profiles where referral_code is null loop
    update public.profiles set referral_code = public.generate_referral_code(r.full_name) where id = r.id;
  end loop;
end $$;

-- ------------------------------------------------------------
-- 4. WHAT A STUDENT MAY CHANGE ON THEIR OWN PROFILE
--    has_completed_challenge: yes (the app ticks it when the 5-minute challenge ends).
--    referral_code and referred_by: no. They are set once at signup and only you can change them.
-- ------------------------------------------------------------
grant update (has_completed_challenge) on public.profiles to authenticated;

-- ------------------------------------------------------------
-- 5. GUEST PRACTICE: visitors who are not logged in can read Chapter 1 only
--    (is_trial_topic = the first chapter of a board, the same rule the free trial already uses.
--     Your table calls this topic_id, not chapter_id. Locked chapters stay hidden.)
-- ------------------------------------------------------------
grant usage on schema public to anon;
grant select on public.questions to anon;
grant select on public.topics    to anon;
grant execute on function public.is_trial_topic(integer) to anon;

drop policy if exists "questions: guests read chapter 1" on public.questions;
create policy "questions: guests read chapter 1" on public.questions
  for select to anon
  using (is_published and public.is_trial_topic(topic_id));

drop policy if exists "topics: guests read chapter 1" on public.topics;
create policy "topics: guests read chapter 1" on public.topics
  for select to anon
  using (chapter_number = 1 and parent_id is null);
