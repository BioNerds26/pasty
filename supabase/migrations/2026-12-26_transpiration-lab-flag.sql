-- Stage 17: the switch for the fifth virtual lab.
-- Run once in the Supabase SQL Editor. Safe to run again.
--
-- The table and its policies are created by 2026-12-17_13_feature-flags.sql; this only adds the
-- row, at 'admins', the same way the other four labs started. Nothing goes live to students until
-- the teacher moves it to everyone in Admin -> Switches.

insert into public.feature_flags (key, name, description, state) values
  (
    'transpiration_lab',
    'Virtual lab: transpiration and wind',
    'The Paper 6 potometer experiment: a fan at five wind speeds, the air bubble timed along a ruler in five minutes, the rate of water uptake worked out, and the value at 15 km/h read off the student''s own graph.',
    'admins'
  )
on conflict (key) do nothing;
