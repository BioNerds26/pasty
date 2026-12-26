-- Stage 15: the switch for the third virtual lab.
-- Run once in the Supabase SQL Editor. Safe to run again.
--
-- The table and its policies are created by 2026-12-17_13_feature-flags.sql; this only adds the
-- row, at 'admins', the same way the first two labs started. Nothing goes live to students until
-- the teacher moves it to everyone in Admin -> Switches.

insert into public.feature_flags (key, name, description, state) values
  (
    'osmosis_lab',
    'Virtual lab: osmosis and sucrose',
    'The Paper 6 osmosis experiment: potato cylinders weighed before and after six sucrose concentrations, the percentage change calculated, and the isotonic point read off the student''s own graph.',
    'admins'
  )
on conflict (key) do nothing;
