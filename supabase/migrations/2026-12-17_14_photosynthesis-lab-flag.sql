-- Stage 14: the switch for the second virtual lab.
-- Run once in the Supabase SQL Editor. Safe to run again.
--
-- The table and its policies are created by 2026-12-17_13_feature-flags.sql; this only adds the
-- row, at 'admins', the same way the first lab started. Nothing goes live to students until the
-- teacher moves it to everyone in Admin -> Test features.

insert into public.feature_flags (key, name, description, state) values
  (
    'photosynthesis_lab',
    'Virtual lab: photosynthesis and light',
    'The Paper 6 experiment: the student moves the lamp, counts the bubbles of oxygen and finds the plateau on his own graph.',
    'admins'
  )
on conflict (key) do nothing;
