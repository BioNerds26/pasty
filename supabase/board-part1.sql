-- ============================================================
-- PASTY: exam board isolation  |  PART 1 of 2
-- Run this FIRST, on its own. Then run board-part2.sql.
-- Supabase -> SQL Editor -> New query -> paste -> Run
--
-- It only adds new allowed values. Postgres will not let a new value be
-- used in the same run that creates it, which is why this is its own step.
-- Safe to run twice.
-- ============================================================

-- Edexcel IGCSE Biology 4BI1 papers
alter type paper_type add value if not exists 'paper_1b';
alter type paper_type add value if not exists 'paper_2b';

-- Edexcel also sits a January series
alter type exam_session add value if not exists 'jan';
