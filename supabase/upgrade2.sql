-- ============================================================
-- PASTY UX Upgrade 2: mark scheme checklist for written papers
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- Safe to run twice. Nothing is deleted or changed in your existing questions.
-- ============================================================

-- ------------------------------------------------------------
-- questions
-- ------------------------------------------------------------

-- max_marks ALREADY EXISTS in your database (smallint, default 1, from the first schema).
-- The line below does nothing when the column is there. It is included so this file
-- also works on a fresh database.
alter table public.questions
  add column if not exists max_marks smallint not null default 1;

-- The new column: one entry per mark scheme point, for example
--   ["Fewer trees means less **photosynthesis**", "Trees that are burned release carbon dioxide"]
-- Old questions keep an empty list and continue to use their plain-text mark_scheme.
alter table public.questions
  add column if not exists mark_scheme_points jsonb not null default '[]'::jsonb;

alter table public.questions drop constraint if exists mark_scheme_points_is_list;
alter table public.questions
  add constraint mark_scheme_points_is_list check (jsonb_typeof(mark_scheme_points) = 'array');

-- ------------------------------------------------------------
-- user_answers
-- ------------------------------------------------------------

-- marks_awarded ALREADY EXISTS too (numeric(4,1), from the first schema). It stays as it is:
-- it holds whole marks for checklist questions, and it is what the dashboard adds up.
-- Again, this line only matters on a fresh database.
alter table public.user_answers
  add column if not exists marks_awarded numeric(4,1);

-- ------------------------------------------------------------
-- Optional: turn the Edexcel sample written question into a checklist so you can try it.
-- (The Cambridge sample questions keep their plain-text mark scheme, which shows that
--  old questions still work.)
-- ------------------------------------------------------------
update public.questions
set mark_scheme_points = jsonb_build_array(
      'Fewer trees means less **photosynthesis** (so less carbon dioxide is taken in)',
      'Trees that are burned release carbon dioxide ([combustion])',
      'Trees left to rot are decomposed by microorganisms which **respire** and release carbon dioxide'
    ),
    max_marks = 2
where source_code = 'PASTY-SAMPLE-E3'
  and mark_scheme_points = '[]'::jsonb;
