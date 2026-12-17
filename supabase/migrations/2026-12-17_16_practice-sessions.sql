-- Stage 16: leave a practice session and pick it up later.
-- Run once in the Supabase SQL Editor. Safe to run again.
--
-- One row per student: the session they started and have not finished. It lives here rather than in
-- the browser so it follows them from the phone to the laptop.
--
-- Adds only. No existing table or column changes, nothing dropped, and nothing here touches
-- user_answers or how an answer is graded. The site runs without this table (src/lib/practiceSessionStore.js
-- keeps a copy in this browser and falls back to it), and the table tolerates the site not writing
-- to it yet.
--
-- A student sees their own row and nobody else's: no admin policy, so an admin opening the table
-- does not read another student's drafts.

create table if not exists public.practice_sessions (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  board         text not null default 'cambridge',
  title         text not null default 'Practice session',
  mode          text not null default 'classified',
  style         text not null default 'tutor' check (style in ('tutor', 'exam')),
  question_ids  jsonb not null default '[]'::jsonb check (jsonb_typeof(question_ids) = 'array'),
  current_index integer not null default 0 check (current_index >= 0),
  answers       jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  drafts        jsonb not null default '{}'::jsonb check (jsonb_typeof(drafts) = 'object'),
  seconds_used  integer check (seconds_used is null or seconds_used >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.practice_sessions is
  'The practice session a student started and has not finished: the question queue, where they were, what they answered and what they typed but did not submit. One row per student, written by the site, deleted when the session is finished.';

alter table public.practice_sessions enable row level security;

revoke all on public.practice_sessions from anon;
-- Supabase grants these on every new table; a session row is only ever read and written row by row.
revoke truncate, trigger, references on public.practice_sessions from anon, authenticated;
grant select, insert, update, delete on public.practice_sessions to authenticated;

drop policy if exists "practice_sessions own select" on public.practice_sessions;
create policy "practice_sessions own select" on public.practice_sessions
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "practice_sessions own insert" on public.practice_sessions;
create policy "practice_sessions own insert" on public.practice_sessions
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "practice_sessions own update" on public.practice_sessions;
create policy "practice_sessions own update" on public.practice_sessions
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "practice_sessions own delete" on public.practice_sessions;
create policy "practice_sessions own delete" on public.practice_sessions
  for delete to authenticated using (auth.uid() = user_id);
