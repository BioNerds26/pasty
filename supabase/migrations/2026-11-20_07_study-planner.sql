-- ============================================================
-- PASTY: Study planner settings (Revision page)
-- Run once in Supabase -> SQL Editor. Safe to run twice.
--
-- One row per student: school hours, private lessons, exam dates and how far they
-- are in the syllabus. The schedule itself is NOT stored; the app works it out
-- every time from these settings plus the student's results.
--
--   school   [{ "day": 0-6 (0 = Sunday), "start": "08:00", "end": "14:30" }]
--   lessons  [{ "day": 0-6, "start": "17:00", "end": "18:30", "label": "Bio lesson" }]
--   exams    [{ "date": "2026-12-05", "label": "Paper 4" }]
--   current_unit    the unit (1-based position in the syllabus list) the student was on...
--   unit_started_on ...on this date
--   days_per_unit   how many days the student usually needs for one unit; the app moves
--                   them to the next unit automatically after this many days
-- ============================================================

create table if not exists public.study_plan_settings (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  board           text not null check (board in ('cambridge_0610', 'edexcel_4bi1')),
  school          jsonb not null default '[]'::jsonb,
  lessons         jsonb not null default '[]'::jsonb,
  exams           jsonb not null default '[]'::jsonb,
  current_unit    int  not null default 1 check (current_unit between 1 and 60),
  unit_started_on date not null default current_date,
  days_per_unit   int  not null default 7 check (days_per_unit between 1 and 60),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint study_plan_school_ok  check (jsonb_typeof(school)  = 'array' and jsonb_array_length(school)  <= 7  and octet_length(school::text)  <= 2000),
  constraint study_plan_lessons_ok check (jsonb_typeof(lessons) = 'array' and jsonb_array_length(lessons) <= 30 and octet_length(lessons::text) <= 6000),
  constraint study_plan_exams_ok   check (jsonb_typeof(exams)   = 'array' and jsonb_array_length(exams)   <= 20 and octet_length(exams::text)   <= 3000)
);

alter table public.study_plan_settings enable row level security;

-- A student can see and change only their own row
drop policy if exists study_plan_select_own on public.study_plan_settings;
create policy study_plan_select_own on public.study_plan_settings
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists study_plan_insert_own on public.study_plan_settings;
create policy study_plan_insert_own on public.study_plan_settings
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists study_plan_update_own on public.study_plan_settings;
create policy study_plan_update_own on public.study_plan_settings
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists study_plan_delete_own on public.study_plan_settings;
create policy study_plan_delete_own on public.study_plan_settings
  for delete to authenticated using (auth.uid() = user_id);

revoke all on public.study_plan_settings from anon;
revoke all on public.study_plan_settings from public;
grant select, insert, update, delete on public.study_plan_settings to authenticated;

-- ------------------------------------------------------------
-- Check (optional, run after the above):
--   select * from public.study_plan_settings;   -- empty at first
-- Undo (only if you want to remove the feature):
--   drop table public.study_plan_settings;
-- ------------------------------------------------------------
