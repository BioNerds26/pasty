-- ============================================================
-- PASTY Stage 11 · Part 3A: login with username OR email (database side)
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- Safe to run twice. Run it BEFORE you upload the new website files (the new Login page needs it).
-- Run the earlier files first (you already have): upgrade5.sql, board-part2.sql, the two files in supabase/migrations/.
--
-- What this does, in plain English:
--   1. Creates a small private table, login_lookup_attempts, that remembers "somebody looked up this username
--      at this time" so we can slow down people who try to guess usernames. Nobody on the website can read it.
--   2. Creates the function login_email_for(text). The new Login page has ONE box: "Username or email".
--        - If the text contains "@" it is an email, and the function just hands it back (cleaned up).
--        - Otherwise it is a username: the function finds that student's login email and hands it back.
--          (Students made before this stage have a made-up email like name@pasty.example.com. They keep working.)
--        - If the username does not exist it hands back a fixed fake address, never an error and never empty,
--          so the Login page behaves the same way and the next step (the password check) simply fails.
--        - Slow-down rule: at most 10 lookups per username and at most 60 per visitor address in 10 minutes.
--          After that it stops with the message "Too many attempts" (error code 54000).
--
-- What this does NOT do:
--   - It does not touch handle_new_user(), protect_profile_columns(), admin_reset_password() or any other
--     existing function, policy, trigger or table.
--   - It never writes or returns anything except one email string. No passwords, nothing else.
--   - It gives nobody (anon or logged-in) any permission on the new table or on auth.users.
-- ============================================================

-- ------------------------------------------------------------
-- 1. The private memory of recent lookups
--    kind = 'user' (the username that was looked up) or 'ip' (the visitor's address)
-- ------------------------------------------------------------
create table if not exists public.login_lookup_attempts (
  id         bigserial primary key,
  kind       text        not null,
  key        text        not null,
  created_at timestamptz not null default now()
);

-- Make the "how many in the last 10 minutes" count and the clean-up fast
create index if not exists login_lookup_attempts_kind_key_created_idx
  on public.login_lookup_attempts (kind, key, created_at);
create index if not exists login_lookup_attempts_created_idx
  on public.login_lookup_attempts (created_at);

-- Row-level security ON and NO policies = nobody using the website keys can see or change a single row.
alter table public.login_lookup_attempts enable row level security;

-- Supabase can hand out broad default permissions on new tables: take every one of them back.
-- (Only login_email_for() below touches this table, and it runs with its owner's rights.)
revoke all on public.login_lookup_attempts from public, anon, authenticated;
revoke all on sequence public.login_lookup_attempts_id_seq from public, anon, authenticated;

-- ------------------------------------------------------------
-- 2. login_email_for(): "which email do I log in with for this username (or email)?"
--
--    The website calls:  supabase.rpc('login_email_for', { p_identifier: 'khaled.m' })
--    It returns ONE text value and nothing else.
-- ------------------------------------------------------------
create or replace function public.login_email_for(p_identifier text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  -- What the visitor typed, trimmed and in lowercase ("  Khaled.M " -> "khaled.m")
  ident        text := lower(trim(coalesce(p_identifier, '')));
  -- Handed back when the username does not exist. Same kind of value as a real answer, never null.
  fake_email   constant text := 'no-such-user@invalid.invalid';
  max_per_user constant integer := 10;   -- lookups of ONE username in 10 minutes
  max_per_ip   constant integer := 60;   -- lookups from ONE visitor address in 10 minutes
  headers_txt  text;
  hdr          json;
  client_ip    text;
  hits         integer;
  found_email  text;
begin
  -- Nothing typed: same answer as an unknown username
  if ident = '' then
    return fake_email;
  end if;

  -- An email: give it back as it is. Nothing is looked up, so nothing is logged or slowed down.
  if position('@' in ident) > 0 then
    return ident;
  end if;

  -- A real username is 3 to 20 characters: a-z 0-9 _ . (same rule as the signup page and the profiles table).
  -- Anything else cannot exist, so answer "unknown" without logging junk.
  if ident !~ '^[a-z0-9_.]{3,20}$' then
    return fake_email;
  end if;

  -- Housekeeping: forget lookups older than a day
  delete from public.login_lookup_attempts
   where created_at < now() - interval '1 day';

  -- Who is asking? Prefer Cloudflare's own header (the visitor cannot fake it), otherwise the FIRST address in
  -- x-forwarded-for. If the header is missing or malformed we simply skip the per-address limit.
  begin
    headers_txt := nullif(current_setting('request.headers', true), '');
    if headers_txt is not null then
      hdr := headers_txt::json;
      client_ip := nullif(trim(coalesce(hdr->>'cf-connecting-ip', split_part(hdr->>'x-forwarded-for', ',', 1))), '');
    end if;
  exception when others then
    client_ip := null;
  end;
  if client_ip is not null then
    client_ip := left(client_ip, 64);
  end if;

  -- Slow-down rule (counts only the last 10 minutes)
  select count(*) into hits
    from public.login_lookup_attempts
   where kind = 'user' and key = ident
     and created_at > now() - interval '10 minutes';
  if hits >= max_per_user then
    raise exception 'Too many attempts' using errcode = '54000';
  end if;

  if client_ip is not null then
    select count(*) into hits
      from public.login_lookup_attempts
     where kind = 'ip' and key = client_ip
       and created_at > now() - interval '10 minutes';
    if hits >= max_per_ip then
      raise exception 'Too many attempts' using errcode = '54000';
    end if;
  end if;

  -- Remember this lookup (only the username and the address, never the answer)
  insert into public.login_lookup_attempts (kind, key) values ('user', ident);
  if client_ip is not null then
    insert into public.login_lookup_attempts (kind, key) values ('ip', client_ip);
  end if;

  -- The actual lookup: the student's profile gives the id, auth.users gives the login email
  select u.email::text
    into found_email
    from public.profiles p
    join auth.users u on u.id = p.id
   where lower(p.username) = ident
   limit 1;

  return coalesce(nullif(found_email, ''), fake_email);
end $$;

-- Visitors who are not logged in (anon) must be able to call it: that is the whole point of a login box.
revoke all on function public.login_email_for(text) from public;
grant execute on function public.login_email_for(text) to anon, authenticated;

-- Make the API notice the new function straight away
notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- 3. HOW TO TEST (optional, nothing is saved)
--    In the SQL Editor, remove the two dashes at the start of each line of ONE test,
--    select all and Run. Every test ends with "rollback", so nothing is changed
--    (including the lookups the test itself logs).
--    Do ONE test at a time (an error stops the rest of that run).
--    Replace EXISTING_USERNAME with a real student's username (Table Editor -> profiles -> username).
-- ------------------------------------------------------------

-- Test A: a visitor who is not logged in (anon) can call it. Expected: one row with an email-looking value, no error.
-- begin;
-- set local role anon;
-- select public.login_email_for('EXISTING_USERNAME') as answer;
-- rollback;

-- Test B: an existing username returns that student's login email. Expected: same = true
--   (for the old test students, real_email looks like name@pasty.example.com)
-- begin;
-- select u.email                                   as real_email,
--        public.login_email_for(p.username)        as returned_email,
--        u.email = public.login_email_for(p.username) as same
--   from public.profiles p
--   join auth.users u on u.id = p.id
--  where lower(p.username) = lower('EXISTING_USERNAME');
-- rollback;

-- Test C: an unknown username returns the fake address (same kind of value, no error, never empty).
--   An email is handed back cleaned up (lowercase, no spaces) and without a lookup.
--   Expected: unknown_user = no-such-user@invalid.invalid | empty_box = no-such-user@invalid.invalid |
--             typed_email = someone@example.com
-- begin;
-- set local role anon;
-- select public.login_email_for('zz_no_such_user_123')   as unknown_user,
--        public.login_email_for('   ')                   as empty_box,
--        public.login_email_for('  Someone@Example.com ') as typed_email;
-- rollback;

-- Test D: the 11th lookup of ONE username inside 10 minutes is refused.
--   Expected message: OK: the 11th lookup raised: Too many attempts
-- begin;
-- set local role anon;
-- do $$
-- declare i integer;
-- begin
--   for i in 1..10 loop
--     perform public.login_email_for('zz_throttle_test');
--   end loop;
--   begin
--     perform public.login_email_for('zz_throttle_test');
--     raise notice 'FAIL: the 11th lookup did not raise';
--   exception when sqlstate '54000' then
--     raise notice 'OK: the 11th lookup raised: %', sqlerrm;
--   end;
-- end $$;
-- rollback;

-- Test E: the 61st lookup from ONE visitor address (even for different usernames) is refused.
--   Expected message: OK: the 61st lookup raised: Too many attempts
-- begin;
-- set local role anon;
-- select set_config('request.headers', '{"x-forwarded-for":"203.0.113.9, 10.0.0.1"}', true);
-- do $$
-- declare i integer;
-- begin
--   for i in 1..60 loop
--     perform public.login_email_for('zz_ip_test_' || i);
--   end loop;
--   begin
--     perform public.login_email_for('zz_ip_test_last');
--     raise notice 'FAIL: the 61st lookup did not raise';
--   exception when sqlstate '54000' then
--     raise notice 'OK: the 61st lookup raised: %', sqlerrm;
--   end;
-- end $$;
-- rollback;

-- Test F: a missing or broken "who is asking" header does not break the function. Expected: no error, a value each time.
-- begin;
-- set local role anon;
-- select set_config('request.headers', '', true);
-- select public.login_email_for('zz_no_header_test') as empty_headers;
-- select set_config('request.headers', 'not json at all', true);
-- select public.login_email_for('zz_bad_header_test') as broken_headers;
-- rollback;

-- Test G: a visitor cannot read the lookup log. Expected: error "permission denied for table login_lookup_attempts"
-- begin;
-- set local role anon;
-- select count(*) from public.login_lookup_attempts;
-- rollback;

-- Test H: a visitor cannot read the accounts table. Expected: error "permission denied for schema auth" (or for table users)
-- begin;
-- set local role anon;
-- select count(*) from auth.users;
-- rollback;

-- Test I: a logged-in student cannot read the lookup log or auth.users either. Expected: "permission denied" for both
--   Replace STUDENT_UUID with a normal student's id (Table Editor -> profiles -> id). Run each select on its own.
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select count(*) from public.login_lookup_attempts;
-- rollback;
