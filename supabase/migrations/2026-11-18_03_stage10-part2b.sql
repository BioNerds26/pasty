-- ============================================================
-- PASTY Stage 10 · Part 2B: parent invitation funnel (database side)
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- Safe to run twice. Run 2026-11-17_01_stage10-part1.sql and 2026-11-18_02_stage10-part2a.sql first (you already have).
--
-- What this does, in plain English:
--   1. Adds a table, parent_report_shares, that stores the "parent link" a student creates:
--      a secret link token, a small snapshot of the student's results (so the parent sees a fixed report),
--      when it was created, when it expires (30 days), when it was sent, and how many times the parent opened it.
--      Nobody can read or write this table directly, except admins who can read it.
--   2. create_parent_share(): the student's website calls it to create the link (or refresh the same link).
--   3. get_parent_report(): the PUBLIC page /p/<token> calls it. No login needed. It returns the report for a valid
--      link, and nothing (null) for a wrong, expired or stopped link. It never returns phone numbers, username,
--      last name, school, email or the student id.
--   4. mark_parent_share_sent(): the student pressed "Send on WhatsApp" (for the admin "Parent links" tab).
--   5. revoke_parent_share(): "Stop sharing". The old link stops working immediately.
--   6. admin_parent_leads(): the admin "Parent links" tab (admins only).
--   7. my_parent_share(): lets the student's own Profile and Dashboard ask "do I have a working parent link, and was it sent?"
--      (an addition to the list in the task: students cannot read the table, so the screens need this one small function).
--
-- What this does NOT do:
--   - It does not touch handle_new_user(), protect_profile_columns(), or any existing function, policy or trigger.
--   - It does not touch supabase/supabase/growth-funnel.sql (old stray file, never run it).
--   - It does not give anybody INSERT / UPDATE / DELETE on the new table. Only the functions below can change it.
-- ============================================================

-- ------------------------------------------------------------
-- 1. The table
-- ------------------------------------------------------------
create table if not exists public.parent_report_shares (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null references public.profiles(id) on delete cascade,
  token           text not null unique,                       -- the secret part of the link (32 random characters)
  snapshot        jsonb not null,                             -- the small, fixed summary the parent sees
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  expires_at      timestamptz not null default now() + interval '30 days',
  revoked_at      timestamptz,                                -- set when the student presses "Stop sharing"
  first_viewed_at timestamptz,                                -- first time the parent opened the link
  last_viewed_at  timestamptz,
  view_count      integer not null default 0,
  sent_at         timestamptz,                                -- last time the student pressed "Send on WhatsApp"
  sent_count      integer not null default 0
);

-- A student can have only ONE link that has not been stopped.
-- (Stopped links stay in the table as history, so the admin can still see them.)
create unique index if not exists parent_report_shares_one_active_per_student
  on public.parent_report_shares (student_id)
  where revoked_at is null;

-- ------------------------------------------------------------
-- 2. Who can touch the table: nobody directly, except admins can read
-- ------------------------------------------------------------
alter table public.parent_report_shares enable row level security;

revoke all on public.parent_report_shares from anon;
revoke all on public.parent_report_shares from authenticated;

drop policy if exists "admin read" on public.parent_report_shares;
create policy "admin read" on public.parent_report_shares
  for select to authenticated
  using (public.is_admin(auth.uid()));

grant select on public.parent_report_shares to authenticated;
-- (No INSERT / UPDATE / DELETE is granted to anyone. The functions below run with the owner's rights.)

-- ------------------------------------------------------------
-- 3. create_parent_share(): create the parent link, or refresh the one that is already active
--    The website calls:  supabase.rpc('create_parent_share', { p_snapshot: {...} })
--    Returns:            { token, expires_at, ref }     ref = the first 6 characters of the token, in capitals
--
--    - Only a logged-in student can use it.
--    - The snapshot must be a JSON object of at most 30,000 characters.
--    - If the student already has a working link (not stopped, not expired), the SAME token is kept and only the
--      snapshot is refreshed, so a link that was already sent on WhatsApp keeps working.
--    - Otherwise any old link is stopped and a new one is created.
-- ------------------------------------------------------------
create or replace function public.create_parent_share(p_snapshot jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  v_role  text;
  v_row   public.parent_report_shares%rowtype;
begin
  if uid is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;

  select p.role::text into v_role from public.profiles p where p.id = uid;
  if not found or v_role is distinct from 'student' then
    raise exception 'Only students can create a parent link.' using errcode = '42501';
  end if;

  if p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object' then
    raise exception 'The report data is not valid.';
  end if;
  if length(p_snapshot::text) > 30000 then
    raise exception 'The report data is too large.';
  end if;

  -- One call at a time per student, so two quick taps cannot create two links
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));

  select * into v_row
    from public.parent_report_shares s
   where s.student_id = uid
     and s.revoked_at is null
     and s.expires_at > now()
   limit 1
   for update;

  if found then
    update public.parent_report_shares s
       set snapshot = p_snapshot,
           updated_at = now()
     where s.id = v_row.id
    returning * into v_row;
  else
    -- stop any older link (for example one that has expired), then make a fresh one
    update public.parent_report_shares s
       set revoked_at = now()
     where s.student_id = uid
       and s.revoked_at is null;

    insert into public.parent_report_shares (student_id, token, snapshot)
    values (uid, replace(gen_random_uuid()::text, '-', ''), p_snapshot)
    returning * into v_row;
  end if;

  return jsonb_build_object(
    'token',      v_row.token,
    'expires_at', v_row.expires_at,
    'ref',        upper(left(v_row.token, 6))
  );
end $$;

revoke all on function public.create_parent_share(jsonb) from public, anon;
grant execute on function public.create_parent_share(jsonb) to authenticated;

-- ------------------------------------------------------------
-- 4. get_parent_report(): the public parent page. Works WITHOUT login.
--    The website calls:  supabase.rpc('get_parent_report', { p_token: '...' })
--    Returns null when the token does not exist, was stopped, or has expired (it never says which).
--    Otherwise returns: { first_name, board, generated_at, expires_at, ref, is_pro, snapshot }
--      first_name = first word of the student's name, taken from the database (never from the snapshot)
--      is_pro     = does the student have an active Pro plan right now
--    Each successful call counts as one "view" for the admin tab.
--    It NEVER returns: phone numbers, username, last name, school, email or the student id.
-- ------------------------------------------------------------
create or replace function public.get_parent_report(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row   public.parent_report_shares%rowtype;
  v_name  text;
  v_board text;
begin
  -- Quick refusal for things that cannot be a real token
  if p_token is null or length(p_token) < 16 or length(p_token) > 64 then
    return null;
  end if;

  -- Find a working link and count the view in one step
  update public.parent_report_shares s
     set view_count      = s.view_count + 1,
         first_viewed_at = coalesce(s.first_viewed_at, now()),
         last_viewed_at  = now()
   where s.token = p_token
     and s.revoked_at is null
     and s.expires_at > now()
  returning * into v_row;

  if not found then
    return null;
  end if;

  select p.full_name, p.board::text
    into v_name, v_board
    from public.profiles p
   where p.id = v_row.student_id;

  return jsonb_build_object(
    'first_name',   coalesce(split_part(trim(coalesce(v_name, '')), ' ', 1), ''),
    'board',        v_board,
    'generated_at', v_row.updated_at,
    'expires_at',   v_row.expires_at,
    'ref',          upper(left(v_row.token, 6)),
    'is_pro',       public.has_premium(v_row.student_id),
    'snapshot',     v_row.snapshot
  );
end $$;

revoke all on function public.get_parent_report(text) from public;
grant execute on function public.get_parent_report(text) to anon, authenticated;

-- ------------------------------------------------------------
-- 5. mark_parent_share_sent(): "the student pressed Send on WhatsApp"
--    Changes only the logged-in student's own working link.
-- ------------------------------------------------------------
create or replace function public.mark_parent_share_sent()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;

  update public.parent_report_shares s
     set sent_at = now(),
         sent_count = s.sent_count + 1
   where s.student_id = auth.uid()
     and s.revoked_at is null
     and s.expires_at > now();
end $$;

revoke all on function public.mark_parent_share_sent() from public, anon;
grant execute on function public.mark_parent_share_sent() to authenticated;

-- ------------------------------------------------------------
-- 6. revoke_parent_share(): "Stop sharing". The old link stops working at once.
-- ------------------------------------------------------------
create or replace function public.revoke_parent_share()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;

  update public.parent_report_shares s
     set revoked_at = now()
   where s.student_id = auth.uid()
     and s.revoked_at is null;
end $$;

revoke all on function public.revoke_parent_share() from public, anon;
grant execute on function public.revoke_parent_share() to authenticated;

-- ------------------------------------------------------------
-- 7. admin_parent_leads(): the admin "Parent links" tab (admins only)
--    One entry per link, newest first. Besides the fields you asked for it also returns
--    is_pro (does the student have an active plan right now), because a plan that has run out
--    should count as "not subscribed".
-- ------------------------------------------------------------
create or replace function public.admin_parent_leads()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Admins only';
  end if;

  return coalesce(
    (
      select jsonb_agg(
               jsonb_build_object(
                 'student_id',              s.student_id,
                 'full_name',               p.full_name,
                 'username',                p.username,
                 'board',                   p.board::text,
                 'parent_phone',            p.parent_phone,
                 'subscription_tier',       p.subscription_tier,
                 'is_pro',                  public.has_premium(s.student_id),
                 'has_completed_challenge', p.has_completed_challenge,
                 'ref',                     upper(left(s.token, 6)),
                 'created_at',              s.created_at,
                 'sent_at',                 s.sent_at,
                 'sent_count',              s.sent_count,
                 'first_viewed_at',         s.first_viewed_at,
                 'view_count',              s.view_count,
                 'revoked_at',              s.revoked_at,
                 'expires_at',              s.expires_at
               )
               order by s.created_at desc
             )
        from public.parent_report_shares s
        join public.profiles p on p.id = s.student_id
    ),
    '[]'::jsonb
  );
end $$;

revoke all on function public.admin_parent_leads() from public, anon;
grant execute on function public.admin_parent_leads() to authenticated;

-- ------------------------------------------------------------
-- 7. my_parent_share(): "do I have a working parent link?" (for the student's own Profile and Dashboard)
--    Returns null when there is none, otherwise { ref, created_at, expires_at, sent_at, sent_count }.
--    It never returns the token itself, and it only ever looks at the logged-in student's own link.
-- ------------------------------------------------------------
create or replace function public.my_parent_share()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.parent_report_shares%rowtype;
begin
  if auth.uid() is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;

  select * into v_row
    from public.parent_report_shares s
   where s.student_id = auth.uid()
     and s.revoked_at is null
     and s.expires_at > now()
   limit 1;

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'ref',        upper(left(v_row.token, 6)),
    'created_at', v_row.created_at,
    'expires_at', v_row.expires_at,
    'sent_at',    v_row.sent_at,
    'sent_count', v_row.sent_count
  );
end $$;

revoke all on function public.my_parent_share() from public, anon;
grant execute on function public.my_parent_share() to authenticated;

-- Make the API notice the new table and functions straight away
notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- 8. HOW TO TEST (optional, nothing is saved)
--    In the SQL Editor, remove the two dashes at the start of each line of ONE test,
--    select all and Run. Every test ends with "rollback" (or an intentional error), so nothing is changed.
--    Do ONE test at a time (an error stops the rest of that run).
--    Replace STUDENT_UUID and OTHER_STUDENT_UUID with two different normal (non-admin) students' ids
--    (Table Editor -> profiles -> id), and ADMIN_UUID with an admin's id.
--    Tests A and B put a link with the fixed token TESTTOKEN0123456789ABCDEF012345 into the table
--    for the length of the test only (the SQL Editor is allowed to write to it).
-- ------------------------------------------------------------

-- Test A: a visitor (not logged in) can open a valid link and gets NO phone numbers, username or school. Expected:
--   report         = { first_name, board, generated_at, expires_at, ref, is_pro, snapshot } and nothing else
--   keys           = exactly: board, expires_at, first_name, generated_at, is_pro, ref, snapshot
--   leaks          = false   (the text of the answer contains none of: phone, username, school, email, student)
-- begin;
-- update public.parent_report_shares set revoked_at = now() where student_id = 'STUDENT_UUID' and revoked_at is null;
-- insert into public.parent_report_shares (student_id, token, snapshot)
-- values ('STUDENT_UUID', 'TESTTOKEN0123456789ABCDEF012345', '{"version":1,"totals":{"answered":5,"correct":3,"accuracy":60}}');
-- set local role anon;
-- select public.get_parent_report('TESTTOKEN0123456789ABCDEF012345') as report,
--        public.get_parent_report('TESTTOKEN0123456789ABCDEF012345')::text ~* '(phone|username|school|email|student)' as leaks;
-- select k as keys from jsonb_object_keys(public.get_parent_report('TESTTOKEN0123456789ABCDEF012345')) k order by k;
-- rollback;

-- Test B: a wrong token, a too-short token and an expired token all give null (never an error, never a hint).
--   Expected: wrong = null, short = null, expired = null
-- begin;
-- update public.parent_report_shares set revoked_at = now() where student_id = 'STUDENT_UUID' and revoked_at is null;
-- insert into public.parent_report_shares (student_id, token, snapshot, expires_at)
-- values ('STUDENT_UUID', 'TESTTOKEN0123456789ABCDEF012345', '{"version":1}', now() - interval '1 minute');
-- set local role anon;
-- select public.get_parent_report('0123456789abcdef0123456789abcdef') as wrong,
--        public.get_parent_report('abc')                              as short,
--        public.get_parent_report('TESTTOKEN0123456789ABCDEF012345')  as expired;
-- rollback;

-- Test C: a visitor cannot read the table. Expected: error "permission denied for table parent_report_shares"
-- begin;
-- set local role anon;
-- select * from public.parent_report_shares;
-- rollback;

-- Test D: a student cannot INSERT, UPDATE or DELETE rows directly. Run each of the three alone.
--   Expected for each: error "permission denied for table parent_report_shares"
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- insert into public.parent_report_shares (student_id, token, snapshot) values ('STUDENT_UUID', 'hackedhackedhackedhackedhacked12', '{}');
-- rollback;
--
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- update public.parent_report_shares set expires_at = now() + interval '10 years';
-- rollback;
--
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- delete from public.parent_report_shares;
-- rollback;

-- Test E: a student cannot read another student's link (nor their own: only admins can read the table).
--   Expected: own_rows_visible = 0 and other_rows_visible = 0
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"OTHER_STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.create_parent_share('{"version":1}'::jsonb);
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- select (select count(*) from public.parent_report_shares where student_id = 'STUDENT_UUID')       as own_rows_visible,
--        (select count(*) from public.parent_report_shares where student_id = 'OTHER_STUDENT_UUID') as other_rows_visible;
-- rollback;

-- Test F: a normal student cannot use the admin list. Expected: error "Admins only"
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.admin_parent_leads();
-- rollback;

-- Test G: a visitor cannot use the student or admin functions.
--   Expected: error "permission denied for function create_parent_share" (and the same for admin_parent_leads)
-- begin;
-- set local role anon;
-- select public.create_parent_share('{}'::jsonb);
-- rollback;

-- Test H: an admin CAN use the list. Expected: a JSON list (possibly empty), no error.
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"ADMIN_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.admin_parent_leads();
-- rollback;

-- Test I: the whole student life cycle. It ends with an intentional error that prints the answers
--   (so nothing is saved). Expected message: RESULT same_link_kept=true after_stop=<NULL> new_link_differs=true my_share_has_no_token=true
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- do $$
-- declare a jsonb; b jsonb; c jsonb; d jsonb;
-- begin
--   a := public.create_parent_share('{"version":1,"n":1}'::jsonb);
--   b := public.create_parent_share('{"version":1,"n":2}'::jsonb);   -- second tap: same link
--   perform public.mark_parent_share_sent();
--   perform public.revoke_parent_share();                            -- "Stop sharing"
--   c := public.get_parent_report(a->>'token');                      -- the old link must be dead
--   d := public.create_parent_share('{"version":1,"n":3}'::jsonb);   -- a new link after stopping
--   raise exception 'RESULT same_link_kept=% after_stop=% new_link_differs=% my_share_has_no_token=%',
--     (a->>'token') = (b->>'token'), coalesce(c::text, '<NULL>'), (a->>'token') <> (d->>'token'),
--     not (public.my_parent_share() ? 'token');
-- end $$;
-- rollback;
