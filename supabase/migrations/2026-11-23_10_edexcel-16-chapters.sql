-- ============================================================
-- PASTY: Edexcel 4BI1 syllabus structure, 5 sections -> 16 chapters (CH01 to CH16)
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run. Safe to run twice.
--
--   1. The 5 old Edexcel topics (codes '1' to '5', ids 22 to 26) are renamed IN PLACE to CH01 to CH05,
--      so their ids stay the same. chapter_number is 1 to 16, so every screen that sorts by
--      chapter_number (practice selector, admin, bulk import, dashboard, reports) shows 1 to 16.
--   2. CH06 to CH16 are added.
--   3. A check constraint keeps Edexcel topic codes in the form CH01..CH16 (code must match chapter_number).
--   4. CH01 stays the free trial chapter (is_free_topic = true); the others stay locked.
--
-- Safety: the old 5 sections do NOT map one-to-one onto the new chapters (for example old
-- topic 2 "Structures and functions" is now split across CH02 to CH10). If any question is
-- already tagged to the old topics, or any revision plan points at them, this script stops and
-- changes nothing, so the questions can be re-tagged by hand first. Cambridge 0610 is not touched.
-- ============================================================

do $$
declare
  n_questions int;
  n_plans     int;
begin
  -- Only check while the old-style codes still exist (so a second run after you upload questions is fine)
  if exists (select 1 from public.topics where board = 'edexcel_4bi1' and code ~ '^[1-5]$') then
    select count(*) into n_questions
      from public.questions q
      join public.topics t on t.id = q.topic_id
     where t.board = 'edexcel_4bi1' and t.code ~ '^[1-5]$';

    select count(*) into n_plans
      from public.revision_plans rp
     where rp.weak_topic_ids && (select coalesce(array_agg(id), '{}') from public.topics
                                  where board = 'edexcel_4bi1' and code ~ '^[1-5]$');

    if n_questions > 0 or n_plans > 0 then
      raise exception
        'Stopped: % Edexcel question(s) and % revision plan(s) still use the old 5-section topics. Re-tag them to the new chapters first.',
        n_questions, n_plans;
    end if;
  end if;
end $$;

-- The constraint is added at the end; drop it first so this script can run again
alter table public.topics drop constraint if exists topics_edexcel_code_format;

-- Step 1: old codes '1'..'5' -> 'CH01'..'CH05' (same rows, same ids)
update public.topics
   set code = 'CH' || lpad(code, 2, '0')
 where board = 'edexcel_4bi1'
   and code ~ '^[1-5]$';

-- Step 2: the 16 chapters (rows CH01 to CH05 are updated, CH06 to CH16 are inserted)
insert into public.topics (board, code, chapter_number, title, sort_order, is_free_topic) values
  ('edexcel_4bi1', 'CH01',  1, 'The nature and variety of living organisms',              1,  true),
  ('edexcel_4bi1', 'CH02',  2, 'Cell structure and levels of organisation',               2,  false),
  ('edexcel_4bi1', 'CH03',  3, 'Biological molecules',                                    3,  false),
  ('edexcel_4bi1', 'CH04',  4, 'Movement of substances into and out of cells',            4,  false),
  ('edexcel_4bi1', 'CH05',  5, 'Nutrition',                                               5,  false),
  ('edexcel_4bi1', 'CH06',  6, 'Respiration',                                             6,  false),
  ('edexcel_4bi1', 'CH07',  7, 'Gas exchange',                                            7,  false),
  ('edexcel_4bi1', 'CH08',  8, 'Transport',                                               8,  false),
  ('edexcel_4bi1', 'CH09',  9, 'Excretion',                                               9,  false),
  ('edexcel_4bi1', 'CH10', 10, 'Co-ordination and response',                              10, false),
  ('edexcel_4bi1', 'CH11', 11, 'Reproduction',                                            11, false),
  ('edexcel_4bi1', 'CH12', 12, 'Inheritance',                                             12, false),
  ('edexcel_4bi1', 'CH13', 13, 'The organism in the environment and feeding relationships', 13, false),
  ('edexcel_4bi1', 'CH14', 14, 'Cycles within ecosystems and human influences',           14, false),
  ('edexcel_4bi1', 'CH15', 15, 'Food production and selective breeding',                  15, false),
  ('edexcel_4bi1', 'CH16', 16, 'Genetic modification and cloning',                        16, false)
on conflict (board, code) do update
  set chapter_number = excluded.chapter_number,
      title          = excluded.title,
      sort_order     = excluded.sort_order,
      is_free_topic  = excluded.is_free_topic;

-- Step 3: from now on an Edexcel topic must be CH01..CH16 and its code must match its chapter_number
alter table public.topics
  add constraint topics_edexcel_code_format
  check (
    board <> 'edexcel_4bi1'
    or (code ~ '^CH(0[1-9]|1[0-6])$' and code = 'CH' || lpad(chapter_number::text, 2, '0'))
  );

-- Check (should return 16 rows, CH01 to CH16, ids 22 to 26 kept for CH01 to CH05):
--   select id, code, chapter_number, title, is_free_topic
--     from public.topics where board = 'edexcel_4bi1' order by chapter_number;
