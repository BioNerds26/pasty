-- ============================================================
-- PASTY: starter data (syllabus topics + a few SAMPLE questions)
-- Run once in Supabase -> SQL Editor. Safe to run twice.
-- The sample questions are original placeholders written for testing.
-- Delete them before launch:  delete from questions where source_code like 'PASTY-SAMPLE%';
-- ============================================================

-- ---------- Cambridge 0610 topics ----------
insert into public.topics (board, code, chapter_number, title, sort_order) values
  ('cambridge_0610', '1',  1,  'Characteristics and classification of living organisms', 1),
  ('cambridge_0610', '2',  2,  'Organisation of the organism', 2),
  ('cambridge_0610', '3',  3,  'Movement into and out of cells', 3),
  ('cambridge_0610', '4',  4,  'Biological molecules', 4),
  ('cambridge_0610', '5',  5,  'Enzymes', 5),
  ('cambridge_0610', '6',  6,  'Plant nutrition', 6),
  ('cambridge_0610', '7',  7,  'Human nutrition', 7),
  ('cambridge_0610', '8',  8,  'Transport in plants', 8),
  ('cambridge_0610', '9',  9,  'Transport in animals', 9),
  ('cambridge_0610', '10', 10, 'Diseases and immunity', 10),
  ('cambridge_0610', '11', 11, 'Gas exchange in humans', 11),
  ('cambridge_0610', '12', 12, 'Respiration', 12),
  ('cambridge_0610', '13', 13, 'Excretion in humans', 13),
  ('cambridge_0610', '14', 14, 'Coordination and response', 14),
  ('cambridge_0610', '15', 15, 'Drugs', 15),
  ('cambridge_0610', '16', 16, 'Reproduction', 16),
  ('cambridge_0610', '17', 17, 'Inheritance', 17),
  ('cambridge_0610', '18', 18, 'Variation and selection', 18),
  ('cambridge_0610', '19', 19, 'Organisms and their environment', 19),
  ('cambridge_0610', '20', 20, 'Human influences on ecosystems', 20),
  ('cambridge_0610', '21', 21, 'Biotechnology and genetic modification', 21)
on conflict (board, code) do nothing;

-- ---------- Edexcel 4BI1 topics (16 chapters, CH01 to CH16) ----------
-- Already-running databases: use migrations/2026-11-23_10_edexcel-16-chapters.sql instead
-- (it converts the old 5 sections in place). CH01 is the free trial chapter.
insert into public.topics (board, code, chapter_number, title, sort_order, is_free_topic) values
  ('edexcel_4bi1', 'CH01',  1, 'The nature and variety of living organisms',                1,  true),
  ('edexcel_4bi1', 'CH02',  2, 'Cell structure and levels of organisation',                 2,  false),
  ('edexcel_4bi1', 'CH03',  3, 'Biological molecules',                                      3,  false),
  ('edexcel_4bi1', 'CH04',  4, 'Movement of substances into and out of cells',              4,  false),
  ('edexcel_4bi1', 'CH05',  5, 'Nutrition',                                                 5,  false),
  ('edexcel_4bi1', 'CH06',  6, 'Respiration',                                               6,  false),
  ('edexcel_4bi1', 'CH07',  7, 'Gas exchange',                                              7,  false),
  ('edexcel_4bi1', 'CH08',  8, 'Transport',                                                 8,  false),
  ('edexcel_4bi1', 'CH09',  9, 'Excretion',                                                 9,  false),
  ('edexcel_4bi1', 'CH10', 10, 'Co-ordination and response',                                10, false),
  ('edexcel_4bi1', 'CH11', 11, 'Reproduction',                                              11, false),
  ('edexcel_4bi1', 'CH12', 12, 'Inheritance',                                               12, false),
  ('edexcel_4bi1', 'CH13', 13, 'The organism in the environment and feeding relationships', 13, false),
  ('edexcel_4bi1', 'CH14', 14, 'Cycles within ecosystems and human influences',             14, false),
  ('edexcel_4bi1', 'CH15', 15, 'Food production and selective breeding',                    15, false),
  ('edexcel_4bi1', 'CH16', 16, 'Genetic modification and cloning',                          16, false)
on conflict (board, code) do nothing;

-- ---------- Sample questions (skipped if already inserted) ----------
do $$
begin
  if exists (select 1 from public.questions where source_code like 'PASTY-SAMPLE%') then
    return;
  end if;

  -- Paper 2 (MCQ)
  insert into public.questions
    (board, paper, format, topic_id, year, session, variant, question_number, source_code,
     stem, options, correct_option, max_marks, hint, examiner_notes, difficulty, is_free, is_published)
  values
  ('cambridge_0610', 'paper_2', 'mcq',
   (select id from public.topics where board = 'cambridge_0610' and code = '5'),
   2025, 'may_jun', 2, 1, 'PASTY-SAMPLE-1',
   'A student heats a solution of an enzyme to 90 °C. The enzyme stops working. Which statement explains this?',
   '[{"key":"A","text":"The substrate evaporates at 90 °C."},{"key":"B","text":"The active site changes shape so the substrate no longer fits."},{"key":"C","text":"The enzyme is used up in the reaction."},{"key":"D","text":"The enzyme turns into the substrate."}]'::jsonb,
   'B', 1,
   'Think about what happens to the shape of a protein at very high temperatures.',
   'High temperatures denature enzymes: the shape of the active site changes, so the substrate can no longer bind.',
   2, true, true),

  ('cambridge_0610', 'paper_2', 'mcq',
   (select id from public.topics where board = 'cambridge_0610' and code = '3'),
   2025, 'may_jun', 2, 2, 'PASTY-SAMPLE-2',
   'Which term describes the net movement of water molecules from a dilute solution to a concentrated solution through a partially permeable membrane?',
   '[{"key":"A","text":"diffusion"},{"key":"B","text":"osmosis"},{"key":"C","text":"active transport"},{"key":"D","text":"transpiration"}]'::jsonb,
   'B', 1,
   'Only water is moving, and it moves down a water potential gradient.',
   'Osmosis is the net movement of water molecules from a region of higher water potential to a region of lower water potential through a partially permeable membrane.',
   1, true, true),

  ('cambridge_0610', 'paper_2', 'mcq',
   (select id from public.topics where board = 'cambridge_0610' and code = '6'),
   2025, 'may_jun', 2, 3, 'PASTY-SAMPLE-3',
   'Which row shows the raw materials needed for photosynthesis?',
   '[{"key":"A","text":"carbon dioxide and water"},{"key":"B","text":"oxygen and glucose"},{"key":"C","text":"carbon dioxide and glucose"},{"key":"D","text":"oxygen and water"}]'::jsonb,
   'A', 1,
   'Raw materials go in; products come out. Glucose and oxygen are the products.',
   'Plants make glucose and oxygen from carbon dioxide and water, using light energy.',
   1, true, true),

  ('cambridge_0610', 'paper_2', 'mcq',
   (select id from public.topics where board = 'cambridge_0610' and code = '12'),
   2024, 'oct_nov', 1, 1, 'PASTY-SAMPLE-4',
   'Which word equation represents aerobic respiration?',
   '[{"key":"A","text":"glucose + oxygen → carbon dioxide + water"},{"key":"B","text":"carbon dioxide + water → glucose + oxygen"},{"key":"C","text":"glucose → lactic acid"},{"key":"D","text":"glucose → ethanol + carbon dioxide"}]'::jsonb,
   'A', 1,
   'Aerobic means "with oxygen".',
   'Aerobic respiration uses oxygen to release energy from glucose, producing carbon dioxide and water.',
   1, true, true);

  -- Paper 4 (Theory)
  insert into public.questions
    (board, paper, format, topic_id, year, session, variant, question_number, sub_label, source_code,
     stem, mark_scheme, max_marks, hint, difficulty, is_free, is_published)
  values
  ('cambridge_0610', 'paper_4', 'written',
   (select id from public.topics where board = 'cambridge_0610' and code = '10'),
   2025, 'may_jun', 2, 1, '(a)', 'PASTY-SAMPLE-5',
   'Describe how white blood cells help to protect the body against pathogens.',
   E'• Phagocytes engulf (and digest) pathogens\n• Lymphocytes produce antibodies\n• Antibodies are specific to / bind to antigens on the pathogen (causing clumping or destruction)\n• Memory cells remain, giving a faster response if the same pathogen returns\n\nAny three points = 3 marks',
   3,
   'Think about the two main types of white blood cell and what each one does.',
   2, true, true);

  -- Paper 6 (Alternative to Practical)
  insert into public.questions
    (board, paper, format, topic_id, year, session, variant, question_number, source_code,
     stem, mark_scheme, max_marks, hint, difficulty, is_free, is_published)
  values
  ('cambridge_0610', 'paper_6', 'written',
   (select id from public.topics where board = 'cambridge_0610' and code = '6'),
   2025, 'may_jun', 2, 1, 'PASTY-SAMPLE-6',
   E'A student investigates the effect of temperature on photosynthesis. She counts the bubbles of gas released per minute by a piece of pondweed in water at different temperatures.\n\n(a) State the independent variable in this investigation. [1]\n(b) State one variable that must be kept constant. [1]',
   E'(a) temperature of the water (1)\n(b) any one of: light intensity / distance of the lamp / same pondweed (species, mass or length) / carbon dioxide (or hydrogencarbonate) concentration / time period of counting (1)',
   2,
   'The independent variable is the one the student deliberately changes.',
   2, true, true);
end $$;
