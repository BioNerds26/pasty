-- ============================================================
-- PASTY UX Upgrade 5: database security lock + subscription durations
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- (If a "destructive operations" box appears, click Run query. It is expected.)
-- Safe to run twice. Run phase5.sql first if you have not already.
-- ============================================================

-- ------------------------------------------------------------
-- 1. SECURITY LOCK
--    A student can still edit their own name, school and WhatsApp numbers,
--    but can never change these columns on their own profile:
--      is_admin, subscription_tier, subscription_expires_at   (the three you asked for)
--      role, board                                           (extra: role = 'admin' would also make
--                                                             someone an admin, and the board is locked)
--    This runs inside the database, so it holds even if someone edits the website code
--    or calls the API by hand.
--
--    It does NOT block you in the Supabase SQL Editor (no logged-in user there),
--    and it does not block admins (the admin panel buttons keep working).
-- ------------------------------------------------------------
create or replace function public.protect_profile_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  -- SQL Editor, service key, server jobs: nobody is "logged in", so allow
  if auth.uid() is null then
    return new;
  end if;

  -- Admins may change anything
  if public.is_admin(auth.uid()) then
    return new;
  end if;

  -- Everyone else: these columns must stay exactly as they were
  if new.is_admin                is distinct from old.is_admin
     or new.subscription_tier       is distinct from old.subscription_tier
     or new.subscription_expires_at is distinct from old.subscription_expires_at
     or new.role                    is distinct from old.role
     or new.board                   is distinct from old.board
  then
    raise exception 'You are not allowed to change admin, subscription, role or board settings.'
      using errcode = '42501';  -- insufficient_privilege
  end if;

  return new;
end $$;

drop trigger if exists trg_profiles_protect on public.profiles;
create trigger trg_profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ------------------------------------------------------------
-- 2. RLS POLICIES on profiles
--    Students: may update only their own row (policy "profiles: update own", already there).
--    Admins:   may update any row.
--    Together with the trigger above, only an admin can touch subscription fields.
-- ------------------------------------------------------------
drop policy if exists "profiles: admin update any" on public.profiles;
create policy "profiles: admin update any" on public.profiles
  for update to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- (Column permissions from the board update still apply: the website can only write the
--  profile columns it was granted. Subscription changes go through the function below.)

-- ------------------------------------------------------------
-- 3. ADD TIME TO A SUBSCRIPTION (used by +1 Month, +3 Months, +Full Session)
--    Sets the plan to Pro and moves the end date forward by p_days.
--    If the student is still Pro, the days are added to their current end date.
--    If they are Free or expired, the days start from today.
-- ------------------------------------------------------------
create or replace function public.admin_extend_subscription(p_student uuid, p_days integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  cur_tier text;
  cur_exp  timestamptz;
  base     timestamptz;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Admins only';
  end if;
  if p_days is null or p_days < 1 or p_days > 400 then
    raise exception 'Days must be between 1 and 400';
  end if;

  select p.subscription_tier, p.subscription_expires_at
    into cur_tier, cur_exp
    from profiles p where p.id = p_student
    for update;
  if not found then
    raise exception 'Student not found';
  end if;

  -- Pro with no end date = unlimited. Adding days would shorten it, so stop.
  if cur_tier = 'pro' and cur_exp is null then
    raise exception 'This student has unlimited Pro. Use Set Free first if you want to change it.';
  end if;

  base := now();
  if cur_tier = 'pro' and cur_exp > now() then
    base := cur_exp;
  end if;

  update profiles
     set subscription_tier = 'pro',
         subscription_expires_at = base + make_interval(days => p_days)
   where id = p_student;

  return (
    select jsonb_build_object(
      'subscription_tier', p.subscription_tier,
      'subscription_expires_at', p.subscription_expires_at
    )
    from profiles p where p.id = p_student
  );
end $$;

revoke all on function public.admin_extend_subscription(uuid, integer) from public, anon;
grant execute on function public.admin_extend_subscription(uuid, integer) to authenticated;

-- "Set Free" keeps using admin_set_subscription(student, false) from phase5.sql.

-- ------------------------------------------------------------
-- 4. HOW TO TEST THE LOCK (optional, nothing is saved)
--    Replace both STUDENT_UUID words with a normal student's id (Table Editor -> profiles -> id),
--    remove the two dashes at the start of each line, select all and Run.
--    You should get an error ("permission denied" or "not allowed"): that means it is locked.
-- ------------------------------------------------------------
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- update public.profiles set subscription_tier = 'pro' where id = 'STUDENT_UUID';
-- rollback;
