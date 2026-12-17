-- Stage 15: the switch for the header mascot.
-- Run once in the Supabase SQL Editor. Safe to run again.
--
-- The table and its policies are created by 2026-12-17_13_feature-flags.sql; this only adds the
-- row, at 'admins', the same way both labs started. No student sees the owl until the teacher
-- moves it to everyone in Admin -> Switches, and switching it to 'off' hides it from everyone.

insert into public.feature_flags (key, name, description, state) values
  (
    'header_mascot',
    'Dodo in the header',
    'Dodo walks out from behind the wordmark once, turns to face the student, waves, blinks and hops, then rests. She lives in the header band only, so she never covers the question, the timer or the answer box.',
    'admins'
  )
on conflict (key) do nothing;
