-- ============================================================
-- PASTY: exam board isolation  |  PART 2 of 2
-- Run AFTER board-part1.sql has finished.
-- Supabase -> SQL Editor -> New query -> paste -> Run
-- (If a "destructive operations" box appears, click Run query. It is expected.)
-- Safe to run twice.
-- ============================================================

-- ------------------------------------------------------------
-- 1. profiles.board  (Cambridge or Edexcel, chosen at signup)
-- ------------------------------------------------------------
-- NOTE: questions.board and topics.board already exist in this database and use
-- the type curriculum_board ('cambridge_0610', 'edexcel_4bi1', ...). profiles.board
-- uses the same type so a student's board matches question rows exactly.

alter table public.profiles add column if not exists board curriculum_board;

-- Accounts made before this update are Cambridge students
update public.profiles set board = 'cambridge_0610' where board is null;

alter table public.profiles alter column board set not null;

alter table public.profiles drop constraint if exists profiles_board_allowed;
alter table public.profiles
  add constraint profiles_board_allowed check (board in ('cambridge_0610', 'edexcel_4bi1'));

-- ------------------------------------------------------------
-- 2. questions.board already exists and is NOT NULL.
--    Add a rule so each board only uses its own papers.
-- ------------------------------------------------------------
alter table public.questions alter column board set not null;

alter table public.questions drop constraint if exists board_allowed;
alter table public.questions
  add constraint board_allowed check (board in ('cambridge_0610', 'edexcel_4bi1')) not valid;

alter table public.questions drop constraint if exists board_paper_match;
alter table public.questions
  add constraint board_paper_match check (
    (board = 'cambridge_0610' and paper in ('paper_2', 'paper_4', 'paper_6'))
    or (board = 'edexcel_4bi1' and paper in ('paper_1b', 'paper_2b'))
  ) not valid;

-- Cambridge papers keep their fixed question types. Edexcel papers can hold
-- either multiple-choice or written questions.
alter table public.questions drop constraint if exists paper_format_match;
alter table public.questions
  add constraint paper_format_match check (
    (paper = 'paper_2' and format = 'mcq')
    or (paper in ('paper_4', 'paper_6') and format = 'written')
    or paper in ('paper_1b', 'paper_2b')
  );

-- ------------------------------------------------------------
-- 3. New accounts: save the chosen board at signup
-- ------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  chosen text := nullif(trim(meta->>'board'), '');
begin
  if chosen is null or chosen not in ('cambridge_0610', 'edexcel_4bi1') then
    raise exception 'Please choose your exam board (Cambridge 0610 or Edexcel 4BI1).';
  end if;

  insert into public.profiles
    (id, role, full_name, username, phone, parent_phone, school, school_year, board)
  values (
    new.id,
    'student',
    coalesce(nullif(trim(meta->>'full_name'), ''), split_part(new.email, '@', 1)),
    lower(nullif(trim(meta->>'username'), '')),
    nullif(trim(meta->>'phone'), ''),
    nullif(trim(meta->>'parent_phone'), ''),
    nullif(trim(meta->>'school'), ''),
    nullif(trim(meta->>'school_year'), ''),
    chosen::curriculum_board
  );

  insert into public.subscriptions (user_id, tier, status)
  values (new.id, 'free', 'active');

  return new;
end $$;

-- ------------------------------------------------------------
-- 4. Lock the board: students can never edit it.
--    (board is deliberately NOT in this list. Only you can change it, in the SQL Editor.)
-- ------------------------------------------------------------
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, target_grade, exam_date, timezone,
              phone, parent_phone, school, school_year)
  on public.profiles to authenticated;

-- ------------------------------------------------------------
-- 5. Database-level isolation: a student can only read their own board's
--    questions and topics, even if someone tampers with the website code.
-- ------------------------------------------------------------
create or replace function public.my_board()
returns curriculum_board language sql stable security definer set search_path = public as $$
  select board from profiles where id = auth.uid();
$$;

drop policy if exists "questions: published and entitled" on public.questions;
create policy "questions: published and entitled" on public.questions
  for select to authenticated
  using (
    public.is_admin(auth.uid())
    or (
      is_published
      and board = public.my_board()
      and (is_free or public.has_premium(auth.uid()))
    )
  );

drop policy if exists "topics: anyone authenticated can read" on public.topics;
drop policy if exists "topics: own board or admin" on public.topics;
create policy "topics: own board or admin" on public.topics
  for select to authenticated
  using (board = public.my_board() or public.is_admin(auth.uid()));

-- ------------------------------------------------------------
-- 5b. Speed: look up questions by board first
-- ------------------------------------------------------------
create index if not exists idx_questions_board_topic
  on public.questions (board, topic_id) where is_published;

-- ------------------------------------------------------------
-- 6. Sample Edexcel questions so the Edexcel side has something to test.
--    They are original placeholders. Delete before launch with:
--      delete from questions where source_code like 'PASTY-SAMPLE-E%';
-- ------------------------------------------------------------
do $$
begin
  if exists (select 1 from public.questions where source_code like 'PASTY-SAMPLE-E%') then
    return;
  end if;

  insert into public.questions
    (board, paper, format, topic_id, year, session, question_number, source_code,
     stem, options, correct_option, max_marks, hint, examiner_notes, difficulty, is_free, is_published)
  values
  ('edexcel_4bi1', 'paper_1b', 'mcq',
   (select id from public.topics where board = 'edexcel_4bi1' and code = '2'),
   2025, 'may_jun', 1, 'PASTY-SAMPLE-E1',
   'Which process moves water from the soil into a root hair cell?',
   '[{"key":"A","text":"osmosis"},{"key":"B","text":"active transport"},{"key":"C","text":"transpiration"},{"key":"D","text":"translocation"}]'::jsonb,
   'A', 1,
   'Water moves down a water potential gradient through a partially permeable membrane.',
   'Water enters root hair cells by osmosis, from a higher to a lower water potential.',
   1, true, true),

  ('edexcel_4bi1', 'paper_2b', 'mcq',
   (select id from public.topics where board = 'edexcel_4bi1' and code = '3'),
   2025, 'may_jun', 1, 'PASTY-SAMPLE-E2',
   'How many chromosomes are in a normal human gamete?',
   '[{"key":"A","text":"23"},{"key":"B","text":"44"},{"key":"C","text":"46"},{"key":"D","text":"92"}]'::jsonb,
   'A', 1,
   'Gametes are haploid: half the number found in body cells.',
   'Human body cells have 46 chromosomes. Gametes are made by meiosis and have 23.',
   1, true, true);

  insert into public.questions
    (board, paper, format, topic_id, year, session, question_number, sub_label, source_code,
     stem, mark_scheme, max_marks, hint, difficulty, is_free, is_published)
  values
  ('edexcel_4bi1', 'paper_1b', 'written',
   (select id from public.topics where board = 'edexcel_4bi1' and code = '4'),
   2025, 'may_jun', 2, '(a)', 'PASTY-SAMPLE-E3',
   'Explain how deforestation can lead to a rise in the concentration of carbon dioxide in the atmosphere.',
   E'• Fewer trees means less photosynthesis (so less carbon dioxide is taken in)\n• Trees that are burned release carbon dioxide (combustion)\n• Trees that are left to rot are decomposed by microorganisms, which respire and release carbon dioxide\n\nAny two points = 2 marks',
   2,
   'Think about what trees take in, and what happens to the carbon stored in them when they are cleared.',
   2, true, true);
end $$;
