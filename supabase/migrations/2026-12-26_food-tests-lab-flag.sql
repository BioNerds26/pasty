-- Stage 16: the switch for the fourth virtual lab.
-- Run once in the Supabase SQL Editor. Safe to run again.
--
-- The table and its policies are created by 2026-12-17_13_feature-flags.sql; this only adds the
-- row, at 'admins', the same way the first three labs started. Nothing goes live to students until
-- the teacher moves it to everyone in Admin -> Switches.

insert into public.feature_flags (key, name, description, state) values
  (
    'food_tests_lab',
    'Virtual lab: food tests',
    'The Paper 6 food tests: four samples tested with iodine, Benedict''s, Biuret and ethanol, the colour read off the tube, and a grid whose last column is the conclusion.',
    'admins'
  )
on conflict (key) do nothing;
