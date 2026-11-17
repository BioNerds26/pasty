-- ============================================================
-- PASTY Phase 5: admin panel, Pro subscriptions, free trial, image storage
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- (If a "destructive operations" box appears, click Run query. It is expected.)
-- Safe to run twice.
-- Run board-part1.sql and board-part2.sql first if you have not already.
-- ============================================================

-- ------------------------------------------------------------
-- 1. New profile columns
-- ------------------------------------------------------------
alter table public.profiles
  add column if not exists is_admin boolean not null default false,
  add column if not exists subscription_tier text not null default 'free',
  add column if not exists subscription_expires_at timestamptz;

alter table public.profiles drop constraint if exists profiles_subscription_tier_check;
alter table public.profiles
  add constraint profiles_subscription_tier_check check (subscription_tier in ('free', 'pro'));

-- Anyone who was already an admin (role = 'admin') keeps working
update public.profiles set is_admin = true where role = 'admin';

-- Students can never edit these three columns themselves. The column-level
-- grant from the board update does not include them, so nothing more is needed.
-- Only an admin (through admin_set_subscription below) or you in the SQL Editor can change them.

-- ------------------------------------------------------------
-- 2. Mark scheme images (questions already have stem_image_urls for diagrams)
-- ------------------------------------------------------------
alter table public.questions
  add column if not exists mark_scheme_image_urls text[] not null default '{}';

-- ------------------------------------------------------------
-- 3. Helper functions now read the profile columns
-- ------------------------------------------------------------
create or replace function public.is_admin(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = uid and (is_admin or role = 'admin'));
$$;

-- "Pro" = tier is pro and the expiry date (if any) has not passed
create or replace function public.has_premium(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles
    where id = uid
      and subscription_tier = 'pro'
      and (subscription_expires_at is null or subscription_expires_at > now())
  );
$$;

-- The free trial: every question in Chapter 1 of a board
create or replace function public.is_trial_topic(t integer)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from topics where id = t and chapter_number = 1 and parent_id is null
  );
$$;

-- ------------------------------------------------------------
-- 4. Who can read which questions
--    Admin: everything.  Student: own board only, and only if the question is
--    free, in the Chapter 1 trial, or the student is Pro.
-- ------------------------------------------------------------
drop policy if exists "questions: published and entitled" on public.questions;
create policy "questions: published and entitled" on public.questions
  for select to authenticated
  using (
    public.is_admin(auth.uid())
    or (
      is_published
      and board = public.my_board()
      and (is_free or public.has_premium(auth.uid()) or public.is_trial_topic(topic_id))
    )
  );
-- (the existing "questions: admin write" policy already lets admins add, edit and delete)

-- ------------------------------------------------------------
-- 5. One-click Pro for the admin panel
--    Activate = Pro for 1 year. If the student is already Pro, it adds a year to the end date.
--    Deactivate = back to Free.
-- ------------------------------------------------------------
create or replace function public.admin_set_subscription(p_student uuid, p_activate boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  current_exp timestamptz;
  start_from  timestamptz;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Admins only';
  end if;

  if p_activate then
    select p.subscription_expires_at into current_exp
      from profiles p where p.id = p_student and p.subscription_tier = 'pro';
    start_from := greatest(now(), coalesce(current_exp, now()));
    update profiles
       set subscription_tier = 'pro',
           subscription_expires_at = start_from + interval '1 year'
     where id = p_student;
  else
    update profiles
       set subscription_tier = 'free',
           subscription_expires_at = null
     where id = p_student;
  end if;

  if not found then
    raise exception 'Student not found';
  end if;

  return (
    select jsonb_build_object(
      'subscription_tier', p.subscription_tier,
      'subscription_expires_at', p.subscription_expires_at
    )
    from profiles p where p.id = p_student
  );
end $$;

revoke all on function public.admin_set_subscription(uuid, boolean) from public, anon;
grant execute on function public.admin_set_subscription(uuid, boolean) to authenticated;

-- ------------------------------------------------------------
-- 6. Storage bucket for diagrams and mark scheme images
--    Public to read (so images show for every student), admin-only to change.
--    If this section errors, create the bucket by hand instead:
--    Storage -> New bucket -> name: question-images -> turn ON "Public bucket".
--    Then run only the four "create policy" statements below.
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'question-images', 'question-images', true,
  5242880,  -- 5 MB per image
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "question-images: public read" on storage.objects;
create policy "question-images: public read" on storage.objects
  for select using (bucket_id = 'question-images');

drop policy if exists "question-images: admin upload" on storage.objects;
create policy "question-images: admin upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'question-images' and public.is_admin(auth.uid()));

drop policy if exists "question-images: admin update" on storage.objects;
create policy "question-images: admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'question-images' and public.is_admin(auth.uid()));

drop policy if exists "question-images: admin delete" on storage.objects;
create policy "question-images: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'question-images' and public.is_admin(auth.uid()));

-- ------------------------------------------------------------
-- 7. MAKE YOURSELF THE ADMIN
--    Replace yourusername with the username you signed up with, then run this line.
--    (Remove the two dashes at the start of the line first.)
-- ------------------------------------------------------------
-- update public.profiles set is_admin = true where username = 'yourusername';
