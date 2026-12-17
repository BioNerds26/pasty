-- Stage 14: a profile that can be rebuilt, and never a page that waits for one
--
-- What this fixes
-- ---------------
-- The app reads the signed-in user's profile with a single-row request. When that request matches
-- no row, PostgREST answers 406 (PGRST116) and returns no error object the page was looking for, so
-- every screen that needs a board (practice, dashboard, plan) waited on a profile that was never
-- coming. The student saw a loading skeleton, then nothing, with no message and no way out.
--
-- Two ways an account reaches that state:
--   1. The account was deleted while its token was still valid. A JWT keeps working until it expires,
--      so a browser that was open when the account went keeps a session for a user that is gone.
--   2. The profile write behind a signup never landed. The signup trigger (handle_new_user) runs in
--      the same transaction as the auth insert, so a failure there aborts the signup rather than
--      leaving an orphan; the row can still be lost afterwards by a manual delete.
--
-- What this adds
-- --------------
-- One function the client may call when it finds no row. It rebuilds the profile from what the auth
-- session already holds, and it refuses when the auth user itself no longer exists, which is how the
-- app tells "the row is missing" from "the account is gone". The client never gets insert rights on
-- profiles: this function is the only path, and it only ever touches the caller's own row.
--
-- Run once in the Supabase SQL Editor. Safe to run twice.

create or replace function public.ensure_my_profile()
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  uid      uuid := auth.uid();
  existing public.profiles;
  meta     jsonb;
  email    text;
  name     text;
begin
  if uid is null then
    return null;
  end if;

  select * into existing from public.profiles where id = uid;
  if found then
    return existing;
  end if;

  -- No row. Is there still an account behind this token?
  select u.raw_user_meta_data, u.email into meta, email
  from auth.users u
  where u.id = uid;

  if not found then
    -- The account was deleted and the token outlived it. Nothing to rebuild.
    return null;
  end if;

  name := coalesce(
    nullif(trim(meta->>'full_name'), ''),
    nullif(split_part(coalesce(email, ''), '@', 1), ''),
    'Student'
  );

  insert into public.profiles (id, full_name, role)
  values (uid, name, 'student'::user_role)
  on conflict (id) do nothing;

  -- The signup trigger also opens a free subscription; keep the two paths the same.
  if to_regclass('public.subscriptions') is not null then
    insert into public.subscriptions (user_id, tier, status)
    select uid, 'free', 'active'
    where not exists (select 1 from public.subscriptions s where s.user_id = uid);
  end if;

  select * into existing from public.profiles where id = uid;
  return existing;
end $$;

revoke all on function public.ensure_my_profile() from public;
grant execute on function public.ensure_my_profile() to authenticated;
