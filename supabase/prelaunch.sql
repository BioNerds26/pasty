-- ============================================================
-- PASTY pre-launch migration
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- Safe to run twice. (If a "destructive operations" box appears, click Run query. It is expected.)
--
-- 1. Question reports (the Report button -> admin "Reported questions" tab)
-- 2. Admin "Reset Password" for a student (no email needed)
-- ============================================================

-- ------------------------------------------------------------
-- 1. QUESTION REPORTS
--    This table was first created in schema.sql. Nothing is dropped or renamed here, so any reports
--    you already have are kept. Names that differ from your wish list, on purpose:
--      student column = user_id   (the app already uses it)
--      status         = 'open' (shown as "Pending"), 'reviewing', 'resolved', 'dismissed'
-- ------------------------------------------------------------
do $$ begin
  create type report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
exception when duplicate_object then null;
end $$;

create table if not exists public.question_reports (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  reason      text not null check (reason in
                ('wrong_answer','typo','broken_image','bad_video','unclear','other')),
  details     text,
  status      report_status not null default 'open',
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists idx_reports_status   on public.question_reports(status, created_at desc);
create index if not exists idx_reports_question on public.question_reports(question_id);

alter table public.question_reports enable row level security;

-- Students: may send a report as themselves, and see their own reports.
-- Admins: see, update and delete every report.
drop policy if exists "reports: insert own"          on public.question_reports;
drop policy if exists "reports: read own or admin"   on public.question_reports;
drop policy if exists "reports: admin update"        on public.question_reports;
drop policy if exists "reports: admin delete"        on public.question_reports;

create policy "reports: insert own" on public.question_reports
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'open' and resolved_at is null);

create policy "reports: read own or admin" on public.question_reports
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));

create policy "reports: admin update" on public.question_reports
  for update to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

create policy "reports: admin delete" on public.question_reports
  for delete to authenticated
  using (public.is_admin(auth.uid()));

revoke all on public.question_reports from anon;
grant select, insert, update, delete on public.question_reports to authenticated;

-- ------------------------------------------------------------
-- 2. ADMIN: SET A NEW TEMPORARY PASSWORD FOR A STUDENT
--    Only an admin can run it (checked inside). Students log in with a username, so there is no email
--    to reset. The student is signed out on every device.
-- ------------------------------------------------------------
create or replace function public.admin_reset_password(p_student uuid, p_password text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Admins only';
  end if;
  if p_password is null or length(p_password) < 8 then
    raise exception 'The password must be at least 8 characters long';
  end if;
  if length(p_password) > 72 then
    raise exception 'The password must be 72 characters or fewer';
  end if;
  if not exists (select 1 from public.profiles where id = p_student) then
    raise exception 'Student not found';
  end if;

  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         updated_at = now()
   where id = p_student;
  if not found then
    raise exception 'This student has no login account';
  end if;

  -- Sign the student out of every device (ignored if this Supabase version has no sessions table)
  begin
    delete from auth.sessions where user_id = p_student;
  exception when others then null;
  end;
end $$;

revoke all on function public.admin_reset_password(uuid, text) from public, anon;
grant execute on function public.admin_reset_password(uuid, text) to authenticated;
