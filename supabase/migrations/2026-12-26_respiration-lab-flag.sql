-- Stage 18: the switch for the sixth virtual lab.
-- Run once in the Supabase SQL Editor. Safe to run again.
--
-- The table and its policies are created by 2026-12-17_13_feature-flags.sql; this only adds the
-- row, at 'admins', the same way the other five labs started. Nothing goes live to students until
-- the teacher moves it to everyone in Admin -> Switches.

insert into public.feature_flags (key, name, description, state) values
  (
    'respiration_lab',
    'Virtual lab: respiration in seeds',
    'The Paper 6 respiration experiment: hydrogencarbonate indicator over living seeds and over boiled seeds, the colour read at set times, and the boiled tube standing as the control.',
    'admins'
  )
on conflict (key) do nothing;
