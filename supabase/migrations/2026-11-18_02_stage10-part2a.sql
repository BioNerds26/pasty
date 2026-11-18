-- ============================================================
-- PASTY Stage 10 · Part 2A: configurable free topics + guest (no account) practice
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- Safe to run twice. Run phase5.sql, board-part2.sql and 2026-11-17_01_stage10-part1.sql first (you already have).
--
-- What this does, in plain English:
--   1. Adds topics.is_free_topic: a switch per topic that says "this topic is free".
--      The first time only, it switches ON Chapter 1 of each board, so the site behaves exactly as it does today.
--      (If you run this file again later it will NOT switch Chapter 1 back on if you turned it off.)
--   2. Changes is_trial_topic() so it reads that switch instead of the fixed "Chapter 1" rule.
--      Same name and same inputs, so the existing student rule "questions: published and entitled" keeps working unchanged.
--   3. Adds admin_set_topic_free(): the admin panel calls it to flip the switch. Only admins can use it.
--   4. Lets visitors who are NOT logged in (guests) read published questions of free topics, and the free topics themselves.
--      Nothing else: guests cannot read locked topics, unpublished questions, answers, profiles, and cannot write anything.
--
-- What this does NOT do:
--   - It does not touch handle_new_user(), protect_profile_columns(), or any other function, policy or trigger.
--   - It does not touch supabase/supabase/growth-funnel.sql (old stray file, never run it).
-- ============================================================

-- ------------------------------------------------------------
-- 1. The free-topic switch on topics
--    Created and back-filled only when the column does not exist yet,
--    so running this file twice never undoes a choice you made in the admin panel.
-- ------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
      from information_schema.columns
     where table_schema = 'public'
       and table_name   = 'topics'
       and column_name  = 'is_free_topic'
  ) then
    alter table public.topics
      add column is_free_topic boolean not null default false;

    -- Day one: same behaviour as before = Chapter 1 (top-level topic) of every board is free
    update public.topics
       set is_free_topic = true
     where chapter_number = 1
       and parent_id is null;
  end if;
end $$;

-- ------------------------------------------------------------
-- 2. is_trial_topic(): "is this topic free?"
--    True when the topic itself, or its parent topic, has is_free_topic = true.
--    Same name and same input as phase5.sql, so the student policy
--    "questions: published and entitled" needs no change.
-- ------------------------------------------------------------
create or replace function public.is_trial_topic(t integer)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.topics x
     where x.id = t
       and (
         x.is_free_topic
         or exists (
           select 1
             from public.topics p
            where p.id = x.parent_id
              and p.is_free_topic
         )
       )
  );
$$;

-- The guest rule below calls this function, so guests need permission to run it.
-- It only answers true/false for a topic number; it returns no data.
grant execute on function public.is_trial_topic(integer) to anon, authenticated;

-- ------------------------------------------------------------
-- 3. admin_set_topic_free(): the admin panel switch
--    The website calls:  supabase.rpc('admin_set_topic_free', { p_topic: 12, p_free: true })
--    Checked inside the database: anyone who is not an admin gets "Admins only".
--    (No direct UPDATE permission on topics is given to anyone.)
-- ------------------------------------------------------------
create or replace function public.admin_set_topic_free(p_topic integer, p_free boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Admins only';
  end if;
  if p_free is null then
    raise exception 'Choose free or locked';
  end if;

  update public.topics
     set is_free_topic = p_free
   where id = p_topic;

  if not found then
    raise exception 'Topic not found';
  end if;
end $$;

revoke all on function public.admin_set_topic_free(integer, boolean) from public, anon;
grant execute on function public.admin_set_topic_free(integer, boolean) to authenticated;

-- ------------------------------------------------------------
-- 4. Guests (not logged in = the "anon" role): read-only, free topics only
--    Row-level security was already ON for both tables; the line is repeated so this file is self-contained.
-- ------------------------------------------------------------
alter table public.questions enable row level security;
alter table public.topics    enable row level security;

-- Start clean on these two tables, then give back SELECT only.
-- (Supabase can give new tables broad default permissions; this makes sure guests can only read.)
revoke all on public.questions from anon;
revoke all on public.topics    from anon;
grant select on public.questions to anon;
grant select on public.topics    to anon;

-- Guests can read a question only if it is published AND its topic is free.
-- Locked topics and unpublished questions return zero rows.
drop policy if exists "questions: guests read free topics" on public.questions;
create policy "questions: guests read free topics" on public.questions
  for select to anon
  using (is_published and public.is_trial_topic(topic_id));

-- Guests can see only the topics that are switched to free.
drop policy if exists "topics: guests read free topics" on public.topics;
create policy "topics: guests read free topics" on public.topics
  for select to anon
  using (is_free_topic);

-- Nothing else is given to guests: no INSERT / UPDATE / DELETE anywhere, and no access to
-- profiles, user_answers or any other table is added by this file.

-- Make the API notice the new column and function straight away
notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- 5. HOW TO TEST (optional, nothing is saved)
--    In the SQL Editor, remove the two dashes at the start of each line of ONE test,
--    select all and Run. Every test ends with "rollback", so nothing is changed.
--    Do ONE test at a time (an error stops the rest of that run).
--    Replace STUDENT_UUID in tests J and L with a normal (non-admin) student's id
--    (Table Editor -> profiles -> id).
-- ------------------------------------------------------------

-- Test A: what a guest can see. Expected:
--   questions_guest_can_see   = a number > 0 if at least one published question exists in a free topic
--   locked_topic_questions    = 0   (questions of locked topics are invisible)
--   unpublished_questions     = 0   (drafts are invisible)
--   topics_guest_can_see      = the number of free topics (e.g. 2 on day one: Chapter 1 of each board)
--   locked_topics             = 0   (locked topics are invisible)
-- Tip: run it once more WITHOUT the "set local role anon" line to see the real totals for comparison.
-- begin;
-- set local role anon;
-- select
--   (select count(*) from public.questions)                                            as questions_guest_can_see,
--   (select count(*) from public.questions where not public.is_trial_topic(topic_id))  as locked_topic_questions,
--   (select count(*) from public.questions where not is_published)                     as unpublished_questions,
--   (select count(*) from public.topics)                                               as topics_guest_can_see,
--   (select count(*) from public.topics where not is_free_topic)                       as locked_topics;
-- rollback;

-- Test B: a guest can read a published question of a free topic (should list up to 3 rows)
-- begin;
-- set local role anon;
-- select q.id, q.board, q.format, left(q.stem, 60) as stem, t.chapter_number, t.title
--   from public.questions q
--   join public.topics t on t.id = q.topic_id
--  limit 3;
-- rollback;

-- Test C: a guest cannot INSERT a question. Expected: error "permission denied for table questions"
-- begin;
-- set local role anon;
-- insert into public.questions (stem) values ('hacked');
-- rollback;

-- Test D: a guest cannot UPDATE a question. Expected: error "permission denied for table questions"
-- begin;
-- set local role anon;
-- update public.questions set is_free = true;
-- rollback;

-- Test E: a guest cannot DELETE a question. Expected: error "permission denied for table questions"
-- begin;
-- set local role anon;
-- delete from public.questions;
-- rollback;

-- Test F: a guest cannot change a topic (cannot make a topic free). Expected: error "permission denied for table topics"
-- begin;
-- set local role anon;
-- update public.topics set is_free_topic = true;
-- rollback;

-- Test G: a guest cannot INSERT into topics. Expected: error "permission denied for table topics"
-- begin;
-- set local role anon;
-- insert into public.topics (board, code, chapter_number, title) values ('cambridge_0610', 'x', 99, 'hacked');
-- rollback;

-- Test H: a guest cannot save an answer. Expected: an error
--   ("permission denied for table user_answers" or "new row violates row-level security policy")
-- begin;
-- set local role anon;
-- insert into public.user_answers (user_id, question_id, selected_option, is_correct)
-- values (gen_random_uuid(), gen_random_uuid(), 'A', true);
-- rollback;

-- Test I: a guest cannot change a profile. Expected: error "permission denied for table profiles",
--   OR a result of 0 (no row can be changed). Never anything above 0.
-- begin;
-- set local role anon;
-- with changed as (update public.profiles set is_admin = true returning 1)
-- select count(*) as profiles_changed from changed;
-- rollback;

-- Test J: a normal student cannot use the admin switch. Expected: error "Admins only"
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.admin_set_topic_free(1, true);
-- rollback;

-- Test K: a guest cannot use the admin switch. Expected: error "permission denied for function admin_set_topic_free"
-- begin;
-- set local role anon;
-- select public.admin_set_topic_free(1, true);
-- rollback;

-- Test L: a student still sees exactly the same questions as before (own board, published, free topic / free question / Pro).
--   Compare these two numbers with what you expect for that student.
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select count(*) as questions_student_can_see from public.questions;
-- rollback;
