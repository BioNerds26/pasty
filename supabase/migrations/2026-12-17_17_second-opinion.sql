-- ============================================================
-- Second opinion on one rejected table cell
--
-- A free-text cell of a complete_table question is marked by the deterministic matcher in
-- src/lib/completeTable.js. When that matcher rejects an answer, the edge function asks the AI
-- examiner one closed-set question: do these words mean accepted answer #3, or none?
--
-- This migration adds only what that needs, and touches nothing the grading path uses:
--   second_opinion_settings   one row: the kill switch and the limits
--   second_opinion_log        one row per attempt (never read by students)
--   second_opinion_verdicts   the cache, keyed by question + cell + the exact words
--   second_opinion_cached / _reserve / _finish / _record   service-role only
--
-- Off means today's behaviour, exactly: the client never asks, and the function returns
-- accepted:false without calling a provider.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Settings: the kill switch lives here, so it needs no deploy.
-- ------------------------------------------------------------
create table if not exists public.second_opinion_settings (
  id                       integer     primary key default 1 check (id = 1),
  enabled                  boolean     not null default true,
  per_minute_limit         integer     not null default 30,
  daily_limit              integer     not null default 5000,
  per_student_daily_limit  integer     not null default 50,
  max_answer_chars         integer     not null default 1500,
  updated_at               timestamptz not null default now()
);

insert into public.second_opinion_settings (id) values (1) on conflict (id) do nothing;

alter table public.second_opinion_settings enable row level security;
revoke all on public.second_opinion_settings from public, anon, authenticated;
grant select on public.second_opinion_settings to authenticated;

-- Admins may read the switch (so an admin page can show it). Only the owner, in SQL, flips it.
drop policy if exists "second_opinion_settings: admin select" on public.second_opinion_settings;
create policy "second_opinion_settings: admin select" on public.second_opinion_settings
  for select to authenticated using (public.is_admin(auth.uid()));

-- ------------------------------------------------------------
-- 2. Log: one row per attempt. Counters only; the student's words are kept for review.
-- ------------------------------------------------------------
create table if not exists public.second_opinion_log (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references public.profiles (id) on delete cascade,
  question_id  uuid        not null references public.questions (id) on delete cascade,
  cell_id      text        not null,
  answer_text  text,
  status       text        not null default 'reserved'
                           check (status in ('reserved', 'accepted', 'rejected', 'failed')),
  accepted     boolean,
  provider     text,
  model        text,
  latency_ms   integer,
  error_code   text,
  created_at   timestamptz not null default now(),
  finished_at  timestamptz
);

create index if not exists second_opinion_log_user_idx     on public.second_opinion_log (user_id, created_at);
create index if not exists second_opinion_log_created_idx  on public.second_opinion_log (created_at);
create index if not exists second_opinion_log_open_idx     on public.second_opinion_log (created_at)
  where status = 'reserved';

alter table public.second_opinion_log enable row level security;
revoke all on public.second_opinion_log from public, anon, authenticated;
grant select on public.second_opinion_log to authenticated;

drop policy if exists "second_opinion_log: admin select" on public.second_opinion_log;
create policy "second_opinion_log: admin select" on public.second_opinion_log
  for select to authenticated using (public.is_admin(auth.uid()));

-- ------------------------------------------------------------
-- 3. Cache: the same words on the same cell never cost a second call.
--    Every accepted verdict is also a candidate new accepted answer for that cell, so the
--    firing rate falls as the bank learns the phrasings students actually write.
-- ------------------------------------------------------------
create table if not exists public.second_opinion_verdicts (
  question_id  uuid        not null references public.questions (id) on delete cascade,
  cell_id      text        not null,
  answer_text  text        not null,
  accepted     boolean     not null,
  created_at   timestamptz not null default now(),
  primary key (question_id, cell_id, answer_text)
);

alter table public.second_opinion_verdicts enable row level security;
revoke all on public.second_opinion_verdicts from public, anon, authenticated;

-- ------------------------------------------------------------
-- 4. second_opinion_cached(): the verdict already given for these exact words, or null.
-- ------------------------------------------------------------
create or replace function public.second_opinion_cached(p_question uuid, p_cell text, p_answer text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select accepted
    from public.second_opinion_verdicts
   where question_id = p_question
     and cell_id = p_cell
     and answer_text = p_answer
   limit 1;
$$;

-- ------------------------------------------------------------
-- 5. second_opinion_reserve(): its own counters, separate from ai_grading_logs.
--    A student is never charged an AI grading for being wrong, and the eight gradings a minute
--    that real AI marking uses are not touched.
-- ------------------------------------------------------------
create or replace function public.second_opinion_reserve(
  p_user uuid,
  p_question uuid,
  p_cell text,
  p_answer_chars integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s            public.second_opinion_settings%rowtype;
  v_day_start  timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
  v_minute     integer;
  v_daily      integer;
  v_student    integer;
  v_log        uuid;
begin
  perform pg_advisory_xact_lock(hashtext('pasty_second_opinion_reserve'));

  select * into s from public.second_opinion_settings where id = 1;
  if not found or s.enabled is not true then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;

  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    return jsonb_build_object('ok', false, 'reason', 'not_allowed');
  end if;

  if p_answer_chars is null or p_answer_chars < 2 or p_answer_chars > s.max_answer_chars then
    return jsonb_build_object('ok', false, 'reason', 'bad_length');
  end if;

  select count(*) into v_minute
    from public.second_opinion_log
   where created_at > now() - interval '1 minute';

  select count(*) into v_daily
    from public.second_opinion_log
   where created_at >= v_day_start;

  select count(*) into v_student
    from public.second_opinion_log
   where user_id = p_user
     and created_at >= v_day_start;

  if v_minute >= s.per_minute_limit then
    return jsonb_build_object('ok', false, 'reason', 'minute_limit');
  end if;
  if v_daily >= s.daily_limit then
    return jsonb_build_object('ok', false, 'reason', 'daily_limit');
  end if;
  if v_student >= s.per_student_daily_limit then
    return jsonb_build_object('ok', false, 'reason', 'student_limit');
  end if;

  insert into public.second_opinion_log (user_id, question_id, cell_id, answer_text, status)
  values (p_user, p_question, p_cell, null, 'reserved')
  returning id into v_log;

  return jsonb_build_object('ok', true, 'log_id', v_log);
end;
$$;

-- ------------------------------------------------------------
-- 6. second_opinion_finish(): close an attempt. Never fails the caller.
-- ------------------------------------------------------------
create or replace function public.second_opinion_finish(
  p_id uuid,
  p_status text,
  p_accepted boolean,
  p_provider text,
  p_model text,
  p_latency integer,
  p_error text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.second_opinion_log
     set status = case when p_status in ('accepted', 'rejected', 'failed') then p_status else 'failed' end,
         accepted = p_accepted,
         provider = p_provider,
         model = p_model,
         latency_ms = p_latency,
         error_code = p_error,
         finished_at = now()
   where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- ------------------------------------------------------------
-- 7. second_opinion_record(): remember the verdict so the same words are free next time.
-- ------------------------------------------------------------
create or replace function public.second_opinion_record(
  p_question uuid,
  p_cell text,
  p_answer text,
  p_accepted boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.second_opinion_verdicts (question_id, cell_id, answer_text, accepted)
  values (p_question, p_cell, p_answer, p_accepted)
  on conflict (question_id, cell_id, answer_text) do update set accepted = excluded.accepted;
  return jsonb_build_object('ok', true);
end;
$$;

-- ------------------------------------------------------------
-- 8. Permissions: service role only. Students get nothing here, directly.
-- ------------------------------------------------------------
revoke all on function public.second_opinion_cached(uuid, text, text) from public, anon, authenticated;
revoke all on function public.second_opinion_reserve(uuid, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.second_opinion_finish(uuid, text, boolean, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.second_opinion_record(uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.second_opinion_cached(uuid, text, text) to service_role;
grant execute on function public.second_opinion_reserve(uuid, uuid, text, integer) to service_role;
grant execute on function public.second_opinion_finish(uuid, text, boolean, text, text, integer, text) to service_role;
grant execute on function public.second_opinion_record(uuid, text, text, boolean) to service_role;

-- ------------------------------------------------------------
-- To switch it off in seconds, with no deploy:
--   update public.second_opinion_settings set enabled = false, updated_at = now() where id = 1;
-- ------------------------------------------------------------
