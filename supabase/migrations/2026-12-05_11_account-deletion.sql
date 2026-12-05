-- Stage 13: permanent account deletion
--
-- Deleting a user from auth.users must remove everything that belongs to them, and must never fail
-- on a foreign-key error. Run this once in the Supabase SQL Editor. It is idempotent: running it
-- again changes nothing.
--
-- Checked live on 2026-12-05. Already correct before this file, so nothing to change:
--   profiles.id                         -> auth.users(id)         on delete cascade
--   bookmarks, user_answers, subscriptions, question_reports, revision_plans,
--   ai_grading_logs, weekly_reports_log, parent_report_shares, parent_student_links (both columns),
--   referral_credits.user_id, subscription_orders.student_id -> profiles(id)  on delete cascade
--   subscription_orders.confirmed_by    -> profiles(id)           on delete set null
--   referral_credits.source/reserved_order_id -> subscription_orders on delete set null
--   study_plan_settings.user_id         -> auth.users(id)         on delete cascade
--
-- Missing before this file: two tables with a user_id column and NO foreign key at all.
-- Without a key, deleting the user would leave their rows behind.
-- (topic_mastery is a VIEW over user_answers, so it needs no key: it empties when user_answers does.)
-- They are added as NOT VALID: new and changed rows are checked and cascade at once, and existing
-- rows are not re-checked, so the migration can never fail on old data. Run the VALIDATE lines at the
-- bottom later, when you want the check on existing rows too.

-- 1. Make sure the profile itself follows the auth user (safety net; this exists already)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_id_fkey') then
    alter table public.profiles
      add constraint profiles_id_fkey foreign key (id) references auth.users (id) on delete cascade;
  end if;
end $$;

-- 2. Cascade the two base tables that had no foreign key
do $$
begin
  if to_regclass('public.announcement_reads') is not null
     and not exists (select 1 from pg_constraint where conname = 'announcement_reads_user_id_fkey') then
    alter table public.announcement_reads
      add constraint announcement_reads_user_id_fkey
      foreign key (user_id) references public.profiles (id) on delete cascade not valid;
  end if;

  if to_regclass('public.written_attempts') is not null
     and not exists (select 1 from pg_constraint where conname = 'written_attempts_user_id_fkey') then
    alter table public.written_attempts
      add constraint written_attempts_user_id_fkey
      foreign key (user_id) references public.profiles (id) on delete cascade not valid;
  end if;
end $$;

-- 3. Audit reference: keep the order, forget who confirmed it (only if the key is missing)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'subscription_orders_confirmed_by_fkey' and confdeltype = 'n'
  ) then
    alter table public.subscription_orders drop constraint if exists subscription_orders_confirmed_by_fkey;
    alter table public.subscription_orders
      add constraint subscription_orders_confirmed_by_fkey
      foreign key (confirmed_by) references public.profiles (id) on delete set null;
  end if;
end $$;

-- Optional, later (checks the rows that already exist; fails if any orphan row is found):
-- alter table public.announcement_reads validate constraint announcement_reads_user_id_fkey;
-- alter table public.written_attempts   validate constraint written_attempts_user_id_fkey;
