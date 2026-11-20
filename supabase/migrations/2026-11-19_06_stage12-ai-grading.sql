-- ============================================================
-- PASTY Stage 12: AI Examiner grading for written questions (database side)
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- Safe to run twice. Run it BEFORE you deploy the Edge Function and BEFORE you upload the website files.
-- Needs the earlier files already applied (is_admin(), has_premium(), profiles, questions).
--
-- What this does, in plain English:
--   1. ai_grading_settings: ONE row with the owner's switches (who may use it, which Gemini model,
--      daily limits, maximum answer length). It starts with audience = 'off', so nothing changes for students.
--   2. ai_grading_logs: one row per grading attempt (who, which question, success / failed / refused,
--      the marks, how long it took). Only admins can read it. Nobody can write to it from the website.
--   3. ai_grade_reserve(): called ONLY by the Edge Function (service role). It checks every rule
--      (audience, length, daily limit, per-question limit, global limits) in one safe step and
--      "reserves" a place. Only successful gradings use up a student's daily quota.
--   4. ai_grade_finish() and ai_grade_log_refusal(): also service role only. They close a reservation
--      as success / failed, and record refusals (no mark scheme, image question, ...). Refusals never use quota.
--   5. ai_grading_status(): what the website asks ("may I show the AI button? how many left today?").
--   6. admin_update_ai_grading_settings() and admin_ai_grading_overview(): for the admin page /admin/ai-grading.
--   7. Privacy: after 30 days the stored answer text and result of old rows are erased
--      (the counters and status stay, so statistics keep working).
--
-- What this does NOT do:
--   - It does not touch user_answers, profiles, questions, planner, reports, orders or any existing function.
--   - The AI result is advice only. It is never written to user_answers.
--   - It gives students no permission on the new tables and no permission to run the service functions.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Settings (a single row, id = 1)
-- ------------------------------------------------------------
create table if not exists public.ai_grading_settings (
  id                       integer     primary key default 1 check (id = 1),
  audience                 text        not null default 'off' check (audience in ('off', 'admins_only', 'everyone')),
  model                    text        not null default 'gemini-2.5-flash',
  free_daily_limit         integer     not null default 3,
  pro_daily_limit          integer     not null default 30,
  max_answer_chars         integer     not null default 1500,
  per_question_daily_limit integer     not null default 3,
  global_daily_limit       integer     not null default 500,
  global_per_minute_limit  integer     not null default 8,
  updated_at               timestamptz not null default now()
);

insert into public.ai_grading_settings (id) values (1) on conflict (id) do nothing;

alter table public.ai_grading_settings enable row level security;

-- Take back the broad default permissions, then allow only "read" and only for admins (policy below).
-- There is no update permission at all: settings change only through admin_update_ai_grading_settings(),
-- which checks every value first.
revoke all on public.ai_grading_settings from public, anon, authenticated;
grant select on public.ai_grading_settings to authenticated;

drop policy if exists "ai_grading_settings: admin select" on public.ai_grading_settings;
create policy "ai_grading_settings: admin select" on public.ai_grading_settings
  for select to authenticated using (public.is_admin(auth.uid()));

-- ------------------------------------------------------------
-- 2. Logs (one row per attempt)
--    status: reserved (call in progress) | success | failed | refused
--    Only 'success' (and a 'reserved' row younger than 2 minutes) counts toward any limit.
--    question_id can be empty for a refusal about a question that does not exist.
-- ------------------------------------------------------------
create table if not exists public.ai_grading_logs (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references public.profiles (id) on delete cascade,
  question_id  uuid        references public.questions (id) on delete cascade,
  tier         text        not null check (tier in ('free', 'pro', 'admin')),
  status       text        not null check (status in ('reserved', 'success', 'failed', 'refused')),
  answer_chars integer,
  answer_text  text,
  result       jsonb,
  awarded      numeric,
  max_marks    numeric,
  model        text,
  error_code   text,
  latency_ms   integer,
  created_at   timestamptz not null default now(),
  finished_at  timestamptz
);

-- Fast counting for the limits, and fast clean-up of old answers
create index if not exists ai_grading_logs_user_created_idx     on public.ai_grading_logs (user_id, created_at);
create index if not exists ai_grading_logs_question_user_idx    on public.ai_grading_logs (question_id, user_id, created_at);
create index if not exists ai_grading_logs_created_idx          on public.ai_grading_logs (created_at);
create index if not exists ai_grading_logs_retention_idx        on public.ai_grading_logs (created_at)
  where answer_text is not null or result is not null;

alter table public.ai_grading_logs enable row level security;

-- Admins may read. Nobody may insert, update or delete from the website (only the functions below do).
revoke all on public.ai_grading_logs from public, anon, authenticated;
grant select on public.ai_grading_logs to authenticated;

drop policy if exists "ai_grading_logs: admin select" on public.ai_grading_logs;
create policy "ai_grading_logs: admin select" on public.ai_grading_logs
  for select to authenticated using (public.is_admin(auth.uid()));

-- ------------------------------------------------------------
-- 3. ai_grade_reserve(): the gatekeeper. Service role only.
--
--    Checks, in this order:
--      audience -> answer length -> this student's daily limit -> this student's limit on this question
--      -> global daily limit -> global per-minute limit.
--    Admins always pass the audience check (even when it is 'off', so the owner can set everything up),
--    and they skip the two per-student limits, but they still count toward the global limits.
--    The day starts at midnight Cairo time.
--    Success: adds a 'reserved' row and returns {ok:true, log_id, tier, used_today, daily_limit, model, max_answer_chars}.
--    Otherwise: {ok:false, reason, used_today, daily_limit}, and nothing is reserved.
--
--    pg_advisory_xact_lock makes two requests at the same moment take turns, so nobody can slip past a limit.
-- ------------------------------------------------------------
create or replace function public.ai_grade_reserve(p_user uuid, p_question uuid, p_answer_chars integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s            public.ai_grading_settings%rowtype;
  v_admin      boolean;
  v_tier       text;
  v_limit      integer;          -- this student's daily limit (null for admins)
  v_used       integer := 0;     -- this student's gradings today
  v_q_used     integer;
  v_global     integer;
  v_minute     integer;
  v_log        uuid;
  -- start of "today" in Cairo, as a point in time
  v_day_start  timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
begin
  perform pg_advisory_xact_lock(hashtext('pasty_ai_grade_reserve'));

  -- Privacy clean-up: answers and results older than 30 days are erased (counters and status stay)
  update public.ai_grading_logs
     set answer_text = null, result = null
   where created_at < now() - interval '30 days'
     and (answer_text is not null or result is not null);

  select * into s from public.ai_grading_settings where id = 1;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'off', 'used_today', 0, 'daily_limit', null);
  end if;

  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    return jsonb_build_object('ok', false, 'reason', 'not_allowed', 'used_today', 0, 'daily_limit', null);
  end if;

  v_admin := public.is_admin(p_user);
  v_tier  := case when v_admin then 'admin' when public.has_premium(p_user) then 'pro' else 'free' end;
  v_limit := case v_tier when 'pro' then s.pro_daily_limit when 'free' then s.free_daily_limit else null end;

  -- 1. audience (admins always pass)
  if not v_admin then
    if s.audience = 'off' then
      return jsonb_build_object('ok', false, 'reason', 'off', 'used_today', 0, 'daily_limit', v_limit);
    elsif s.audience = 'admins_only' then
      return jsonb_build_object('ok', false, 'reason', 'not_allowed', 'used_today', 0, 'daily_limit', v_limit);
    end if;
  end if;

  if not exists (select 1 from public.questions where id = p_question) then
    return jsonb_build_object('ok', false, 'reason', 'not_allowed', 'used_today', 0, 'daily_limit', v_limit);
  end if;

  -- This student's gradings today: successes, plus calls still in progress (younger than 2 minutes)
  select count(*) into v_used
    from public.ai_grading_logs
   where user_id = p_user
     and created_at >= v_day_start
     and (status = 'success' or (status = 'reserved' and created_at > now() - interval '2 minutes'));

  -- 2. answer length
  if coalesce(p_answer_chars, 0) > s.max_answer_chars then
    return jsonb_build_object('ok', false, 'reason', 'too_long', 'used_today', v_used, 'daily_limit', v_limit);
  end if;

  if v_tier <> 'admin' then
    -- 3. this student's daily limit
    if v_used >= v_limit then
      return jsonb_build_object('ok', false, 'reason', 'user_limit', 'used_today', v_used, 'daily_limit', v_limit);
    end if;

    -- 4. this student's limit on this one question
    select count(*) into v_q_used
      from public.ai_grading_logs
     where user_id = p_user
       and question_id = p_question
       and created_at >= v_day_start
       and (status = 'success' or (status = 'reserved' and created_at > now() - interval '2 minutes'));
    if v_q_used >= s.per_question_daily_limit then
      return jsonb_build_object('ok', false, 'reason', 'question_limit', 'used_today', v_used, 'daily_limit', v_limit);
    end if;
  end if;

  -- 5. global daily limit (everyone together, admins included)
  select count(*) into v_global
    from public.ai_grading_logs
   where created_at >= v_day_start
     and (status = 'success' or (status = 'reserved' and created_at > now() - interval '2 minutes'));
  if v_global >= s.global_daily_limit then
    return jsonb_build_object('ok', false, 'reason', 'global_limit', 'used_today', v_used, 'daily_limit', v_limit);
  end if;

  -- 6. global per-minute limit. A call that FAILED a few seconds ago still reached Google,
  --    so failures count here (only here, never against a student's daily quota).
  select count(*) into v_minute
    from public.ai_grading_logs
   where created_at > now() - interval '1 minute'
     and status in ('success', 'reserved', 'failed');
  if v_minute >= s.global_per_minute_limit then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited', 'used_today', v_used, 'daily_limit', v_limit);
  end if;

  insert into public.ai_grading_logs (user_id, question_id, tier, status, answer_chars, model)
  values (p_user, p_question, v_tier, 'reserved', p_answer_chars, s.model)
  returning id into v_log;

  return jsonb_build_object(
    'ok', true,
    'log_id', v_log,
    'tier', v_tier,
    'used_today', v_used,
    'daily_limit', v_limit,
    'model', s.model,
    'max_answer_chars', s.max_answer_chars
  );
end $$;

revoke all on function public.ai_grade_reserve(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.ai_grade_reserve(uuid, uuid, integer) to service_role;

-- ------------------------------------------------------------
-- 4. ai_grade_finish(): close a reservation. Service role only.
--    p_status: 'success' (uses one of the student's daily gradings) or 'failed' / 'refused' (uses none).
--    Returns {ok, used_today, daily_limit, tier} so the website can show "2 left today".
-- ------------------------------------------------------------
create or replace function public.ai_grade_finish(
  p_log     uuid,
  p_status  text,
  p_awarded numeric,
  p_result  jsonb,
  p_error   text,
  p_latency integer,
  p_answer  text,
  p_max     numeric
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r            public.ai_grading_logs%rowtype;
  s            public.ai_grading_settings%rowtype;
  v_used       integer;
  v_limit      integer;
  v_day_start  timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
begin
  if p_status not in ('success', 'failed', 'refused') then
    raise exception 'Bad status: %', p_status;
  end if;

  update public.ai_grading_logs
     set status      = p_status,
         awarded     = case when p_status = 'success' then p_awarded else null end,
         max_marks   = p_max,
         result      = p_result,
         error_code  = left(p_error, 60),
         latency_ms  = p_latency,
         answer_text = left(p_answer, 6000),
         finished_at = now()
   where id = p_log and status = 'reserved'
   returning * into r;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_reserved');
  end if;

  select * into s from public.ai_grading_settings where id = 1;
  v_limit := case r.tier when 'pro' then s.pro_daily_limit when 'free' then s.free_daily_limit else null end;

  select count(*) into v_used
    from public.ai_grading_logs
   where user_id = r.user_id
     and created_at >= v_day_start
     and (status = 'success' or (status = 'reserved' and created_at > now() - interval '2 minutes'));

  return jsonb_build_object('ok', true, 'used_today', v_used, 'daily_limit', v_limit, 'tier', r.tier);
end $$;

revoke all on function public.ai_grade_finish(uuid, text, numeric, jsonb, text, integer, text, numeric) from public, anon, authenticated;
grant execute on function public.ai_grade_finish(uuid, text, numeric, jsonb, text, integer, text, numeric) to service_role;

-- ------------------------------------------------------------
-- 5. ai_grade_log_refusal(): record a refusal (no mark scheme, image question, too short, limit reached...).
--    Service role only. A refusal never uses quota. To stop log spam, at most 20 refusals per student per hour are stored.
-- ------------------------------------------------------------
create or replace function public.ai_grade_log_refusal(p_user uuid, p_question uuid, p_reason text, p_answer_chars integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tier text;
begin
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    return;
  end if;

  if (select count(*) from public.ai_grading_logs
       where user_id = p_user and status = 'refused' and created_at > now() - interval '1 hour') >= 20 then
    return;
  end if;

  v_tier := case when public.is_admin(p_user) then 'admin' when public.has_premium(p_user) then 'pro' else 'free' end;

  insert into public.ai_grading_logs (user_id, question_id, tier, status, answer_chars, error_code, finished_at)
  values (
    p_user,
    case when exists (select 1 from public.questions where id = p_question) then p_question else null end,
    v_tier, 'refused', p_answer_chars, left(coalesce(p_reason, 'unknown'), 60), now()
  );
end $$;

revoke all on function public.ai_grade_log_refusal(uuid, uuid, text, integer) from public, anon, authenticated;
grant execute on function public.ai_grade_log_refusal(uuid, uuid, text, integer) to service_role;

-- ------------------------------------------------------------
-- 6. ai_grading_status(): for the logged-in student's browser.
--    {visible, used_today, daily_limit, max_answer_chars, tier}
--    visible = true for admins (always) and for everyone only when audience = 'everyone'.
--    When not visible it returns only {visible:false}: no setting leaks.
-- ------------------------------------------------------------
create or replace function public.ai_grading_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid        uuid := auth.uid();
  s            public.ai_grading_settings%rowtype;
  v_admin      boolean;
  v_tier       text;
  v_limit      integer;
  v_used       integer;
  v_day_start  timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
begin
  if v_uid is null then
    return jsonb_build_object('visible', false);
  end if;

  select * into s from public.ai_grading_settings where id = 1;
  if not found then
    return jsonb_build_object('visible', false);
  end if;

  v_admin := public.is_admin(v_uid);
  if not v_admin and s.audience <> 'everyone' then
    return jsonb_build_object('visible', false);
  end if;

  v_tier  := case when v_admin then 'admin' when public.has_premium(v_uid) then 'pro' else 'free' end;
  v_limit := case v_tier when 'pro' then s.pro_daily_limit when 'free' then s.free_daily_limit else null end;

  select count(*) into v_used
    from public.ai_grading_logs
   where user_id = v_uid
     and created_at >= v_day_start
     and (status = 'success' or (status = 'reserved' and created_at > now() - interval '2 minutes'));

  return jsonb_build_object(
    'visible', true,
    'used_today', v_used,
    'daily_limit', v_limit,
    'max_answer_chars', s.max_answer_chars,
    'tier', v_tier
  );
end $$;

revoke all on function public.ai_grading_status() from public, anon;
grant execute on function public.ai_grading_status() to authenticated;

-- ------------------------------------------------------------
-- 7. Admin: change the settings. Every value is checked first.
--    Send only the keys you want to change, for example {"audience":"admins_only","model":"gemini-2.5-flash"}.
--    Ranges: limits 0..100000, answer length 100..6000, per-minute 1..60,
--    audience off | admins_only | everyone, model: letters, digits and . _ : / - (no spaces).
-- ------------------------------------------------------------
create or replace function public.admin_update_ai_grading_settings(p_patch jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  k       text;
  r       record;
  n       numeric;
  v_model text;
  v_aud   text;
  s       public.ai_grading_settings%rowtype;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Admins only' using errcode = '42501';
  end if;

  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    raise exception 'Send the settings as an object';
  end if;

  for k in select jsonb_object_keys(p_patch) loop
    if k not in ('audience', 'model', 'free_daily_limit', 'pro_daily_limit', 'max_answer_chars',
                 'per_question_daily_limit', 'global_daily_limit', 'global_per_minute_limit') then
      raise exception 'Unknown setting: %', k;
    end if;
  end loop;

  if p_patch ? 'audience' then
    v_aud := p_patch ->> 'audience';
    if jsonb_typeof(p_patch -> 'audience') <> 'string' or v_aud not in ('off', 'admins_only', 'everyone') then
      raise exception 'audience must be off, admins_only or everyone';
    end if;
  end if;

  if p_patch ? 'model' then
    if jsonb_typeof(p_patch -> 'model') <> 'string' then
      raise exception 'model must be text';
    end if;
    v_model := btrim(p_patch ->> 'model');
    if v_model = '' then
      raise exception 'model cannot be empty';
    end if;
    if v_model ~ '\s' then
      raise exception 'model cannot contain spaces';
    end if;
    if v_model !~ '^[A-Za-z0-9._:/-]{1,100}$' then
      raise exception 'model has characters that are not allowed';
    end if;
  end if;

  for r in
    select * from (values
      ('free_daily_limit', 0, 100000),
      ('pro_daily_limit', 0, 100000),
      ('max_answer_chars', 100, 6000),
      ('per_question_daily_limit', 0, 100000),
      ('global_daily_limit', 0, 100000),
      ('global_per_minute_limit', 1, 60)
    ) as t(name, lo, hi)
  loop
    if p_patch ? r.name then
      if jsonb_typeof(p_patch -> r.name) <> 'number' then
        raise exception '% must be a number', r.name;
      end if;
      n := (p_patch ->> r.name)::numeric;
      if n <> trunc(n) then
        raise exception '% must be a whole number', r.name;
      end if;
      if n < r.lo or n > r.hi then
        raise exception '% must be between % and %', r.name, r.lo, r.hi;
      end if;
    end if;
  end loop;

  update public.ai_grading_settings set
    audience                 = coalesce(v_aud, audience),
    model                    = coalesce(v_model, model),
    free_daily_limit         = coalesce((p_patch ->> 'free_daily_limit')::numeric::integer, free_daily_limit),
    pro_daily_limit          = coalesce((p_patch ->> 'pro_daily_limit')::numeric::integer, pro_daily_limit),
    max_answer_chars         = coalesce((p_patch ->> 'max_answer_chars')::numeric::integer, max_answer_chars),
    per_question_daily_limit = coalesce((p_patch ->> 'per_question_daily_limit')::numeric::integer, per_question_daily_limit),
    global_daily_limit       = coalesce((p_patch ->> 'global_daily_limit')::numeric::integer, global_daily_limit),
    global_per_minute_limit  = coalesce((p_patch ->> 'global_per_minute_limit')::numeric::integer, global_per_minute_limit),
    updated_at               = now()
  where id = 1
  returning * into s;

  return to_jsonb(s);
end $$;

revoke all on function public.admin_update_ai_grading_settings(jsonb) from public, anon;
grant execute on function public.admin_update_ai_grading_settings(jsonb) to authenticated;

-- ------------------------------------------------------------
-- 8. Admin: the overview for /admin/ai-grading
--    {settings, today:{success, failed, refused, reserved, refused_by_reason}, logs:[last 50 with name and username]}
--    "today" starts at midnight Cairo time. The logs list never includes the answer text.
-- ------------------------------------------------------------
create or replace function public.admin_ai_grading_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  s            public.ai_grading_settings%rowtype;
  v_day_start  timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Admins only' using errcode = '42501';
  end if;

  select * into s from public.ai_grading_settings where id = 1;

  return jsonb_build_object(
    'settings', to_jsonb(s),
    'today', jsonb_build_object(
      'success',  (select count(*) from public.ai_grading_logs where created_at >= v_day_start and status = 'success'),
      'failed',   (select count(*) from public.ai_grading_logs where created_at >= v_day_start and status = 'failed'),
      'refused',  (select count(*) from public.ai_grading_logs where created_at >= v_day_start and status = 'refused'),
      'reserved', (select count(*) from public.ai_grading_logs where created_at >= v_day_start and status = 'reserved'),
      'refused_by_reason', coalesce((
        select jsonb_object_agg(reason, n)
          from (select coalesce(error_code, 'unknown') as reason, count(*) as n
                  from public.ai_grading_logs
                 where created_at >= v_day_start and status = 'refused'
                 group by 1) x
      ), '{}'::jsonb),
      'failed_by_reason', coalesce((
        select jsonb_object_agg(reason, n)
          from (select coalesce(error_code, 'unknown') as reason, count(*) as n
                  from public.ai_grading_logs
                 where created_at >= v_day_start and status = 'failed'
                 group by 1) x
      ), '{}'::jsonb)
    ),
    'logs', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.created_at desc)
        from (
          select l.id, l.created_at, l.finished_at, l.tier, l.status, l.answer_chars, l.awarded, l.max_marks,
                 l.model, l.error_code, l.latency_ms, p.full_name, p.username, q.source_code
            from public.ai_grading_logs l
            left join public.profiles p on p.id = l.user_id
            left join public.questions q on q.id = l.question_id
           order by l.created_at desc
           limit 50
        ) t
    ), '[]'::jsonb)
  );
end $$;

revoke all on function public.admin_ai_grading_overview() from public, anon;
grant execute on function public.admin_ai_grading_overview() to authenticated;

-- ------------------------------------------------------------
-- 9. HOW TO TEST (optional, nothing is saved: every block ends with rollback)
--    Replace these words first (Table Editor -> profiles -> id; questions -> id):
--      STUDENT_UUID  a normal FREE student     ADMIN_UUID  an admin     QUESTION_UUID  any question
--    Remove the two dashes at the start of the lines of ONE block, select them and Run. Then the next block.
--    Run the blocks one at a time, in the SQL Editor (you are "postgres" there, so the functions work).
--    TESTS 1, 2 and 7 are SUPPOSED to give errors. An error stops the rest of that block, so in those tests
--    run ONE select line at a time (keep the begin / set_config / set local role lines, change which select is active).
-- ------------------------------------------------------------

-- TEST 1: a student can NOT run the service functions, can NOT read settings or logs
--   Expect: errors "permission denied for function ..." for the two calls, and 0 rows for the two selects.
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100);        -- permission denied
-- select public.ai_grade_finish(gen_random_uuid(), 'success', 1, '{}'::jsonb, null, 10, 'x', 4);  -- permission denied
-- rollback;
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select count(*) from public.ai_grading_settings;                              -- 0
-- select count(*) from public.ai_grading_logs;                                  -- 0
-- select public.ai_grading_status();                                            -- {"visible": false} while audience = 'off'
-- select public.admin_ai_grading_overview();                                    -- error: Admins only
-- rollback;

-- TEST 2: the anonymous (not logged in) visitor can NOT call anything
--   Expect: "permission denied for function" on every line.
-- begin;
-- set local role anon;
-- select public.ai_grading_status();
-- select public.admin_ai_grading_overview();
-- select public.admin_update_ai_grading_settings('{"audience":"everyone"}'::jsonb);
-- select public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100);
-- rollback;

-- TEST 3: audience rule + a failed or refused row does not use quota
--   Expect, in order: off / not_allowed / ok:true / (free_daily_limit is 3, so) three fails use nothing and the 4th still works.
-- begin;
-- update public.ai_grading_settings set audience = 'off';
-- select public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100) ->> 'reason';      -- off
-- update public.ai_grading_settings set audience = 'admins_only';
-- select public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100) ->> 'reason';      -- not_allowed
-- select public.ai_grade_reserve('ADMIN_UUID', 'QUESTION_UUID', 100) ->> 'ok';            -- true (admins always pass)
-- update public.ai_grading_settings set audience = 'everyone', global_per_minute_limit = 60;
-- do $$ declare r jsonb; i int; begin
--   for i in 1..5 loop
--     r := public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100);
--     perform public.ai_grade_finish((r ->> 'log_id')::uuid, 'failed', null, null, 'upstream_error', 100, 'my answer', 4);
--   end loop;
--   perform public.ai_grade_log_refusal('STUDENT_UUID', 'QUESTION_UUID', 'no_mark_scheme', 50);
--   raise notice 'after 5 failures + 1 refusal, used_today = %', public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100) ->> 'used_today';  -- 0
-- end $$;
-- rollback;

-- TEST 4: limits and tiers (free = 3 a day, 2 per question here to see both limits)
--   Expect: 3 x true, then user_limit. With per_question_daily_limit = 2 you get question_limit on the 3rd call.
-- begin;
-- update public.ai_grading_settings set audience = 'everyone', free_daily_limit = 3, per_question_daily_limit = 3, global_per_minute_limit = 60;
-- do $$ declare r jsonb; i int; begin
--   for i in 1..4 loop
--     r := public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100);
--     raise notice 'call %: % (used % of %)', i, coalesce(r ->> 'reason', 'ok'), r ->> 'used_today', r ->> 'daily_limit';
--     if (r ->> 'ok')::boolean then
--       perform public.ai_grade_finish((r ->> 'log_id')::uuid, 'success', 2, '{}'::jsonb, null, 900, 'my answer', 4);
--     end if;
--   end loop;
-- end $$;
-- update public.ai_grading_settings set per_question_daily_limit = 2;
-- select public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100) ->> 'reason';       -- user_limit (checked first)
-- rollback;

-- TEST 5: a stale 'reserved' row stops counting after 2 minutes; too_long; global limits
-- begin;
-- update public.ai_grading_settings set audience = 'everyone', global_per_minute_limit = 60, free_daily_limit = 1;
-- insert into public.ai_grading_logs (user_id, question_id, tier, status, created_at)
--   values ('STUDENT_UUID', 'QUESTION_UUID', 'free', 'reserved', now() - interval '3 minutes');
-- select public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100) ->> 'ok';           -- true (the old reserved row is ignored)
-- select public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100) ->> 'reason';       -- user_limit (the fresh one now counts)
-- select public.ai_grade_reserve('ADMIN_UUID', 'QUESTION_UUID', 99999) ->> 'reason';       -- too_long
-- update public.ai_grading_settings set global_daily_limit = 0;
-- select public.ai_grade_reserve('ADMIN_UUID', 'QUESTION_UUID', 100) ->> 'reason';         -- global_limit (admins count toward global)
-- rollback;

-- TEST 6: the global per-minute limit
--   Expect: ok, ok, then rate_limited (limit set to 2).
-- begin;
-- update public.ai_grading_settings set audience = 'everyone', global_per_minute_limit = 2, global_daily_limit = 100000, free_daily_limit = 100, per_question_daily_limit = 100;
-- select public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100) ->> 'ok';           -- true
-- select public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100) ->> 'ok';           -- true
-- select public.ai_grade_reserve('STUDENT_UUID', 'QUESTION_UUID', 100) ->> 'reason';       -- rate_limited
-- rollback;

-- TEST 7: the settings page rejects bad values (run as the ADMIN)
--   Expect: an error for every line except the last one.
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"ADMIN_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.admin_update_ai_grading_settings('{"audience":"all"}'::jsonb);              -- audience must be ...
-- select public.admin_update_ai_grading_settings('{"model":"gemini 2.5 flash"}'::jsonb);    -- cannot contain spaces
-- select public.admin_update_ai_grading_settings('{"model":""}'::jsonb);                    -- cannot be empty
-- select public.admin_update_ai_grading_settings('{"max_answer_chars":50}'::jsonb);         -- must be between 100 and 6000
-- select public.admin_update_ai_grading_settings('{"global_per_minute_limit":0}'::jsonb);   -- must be between 1 and 60
-- select public.admin_update_ai_grading_settings('{"free_daily_limit":100001}'::jsonb);     -- must be between 0 and 100000
-- select public.admin_update_ai_grading_settings('{"free_daily_limit":2.5}'::jsonb);        -- whole number
-- select public.admin_update_ai_grading_settings('{"hacker":1}'::jsonb);                    -- Unknown setting
-- select public.admin_update_ai_grading_settings('{"audience":"admins_only","free_daily_limit":3}'::jsonb);  -- works
-- select public.admin_ai_grading_overview() -> 'today';                                     -- works
-- rollback;
