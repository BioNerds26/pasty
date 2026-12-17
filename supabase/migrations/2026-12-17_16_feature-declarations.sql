-- Stage 16: a switch comes from the code, so this table follows the declarations.
--
-- Every feature declares itself once, in src/features/defs/*.js, and appears in Admin -> Switches
-- from that declaration alone. A declared feature with no row here is already "On for you only",
-- and the first press on its switch creates the row carrying the words from the declaration. So a
-- new feature needs no SQL at all, and a row left behind by an older build is not a switch: it is
-- ignored, because nothing in the build reads it.
--
-- This file only seeds the three features that existed before the declarations, so a fresh
-- database starts where the live one is. Safe to run again.

insert into public.feature_flags (key, name, description, state) values
  (
    'enzyme_lab',
    'Virtual lab: enzyme and temperature',
    'The Paper 6 experiment on one screen: the student sets the temperature, taps the instruments to read them, meets a reading that does not fit and builds the table and the graph from his own numbers.',
    'admins'
  ),
  (
    'photosynthesis_lab',
    'Virtual lab: photosynthesis and light',
    'The Paper 6 experiment: the student moves the lamp, counts the bubbles of oxygen and finds the plateau on his own graph.',
    'admins'
  ),
  (
    'header_mascot',
    'Dodo in the header',
    'Dodo walks out from behind the wordmark once, turns to face the student, waves, blinks and hops, then rests. She lives in the header band only, so she never covers the question, the timer or the answer box.',
    'admins'
  )
on conflict (key) do nothing;
