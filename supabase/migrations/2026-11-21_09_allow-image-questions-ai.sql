-- ============================================================
-- PASTY: allow AI grading for written questions that have diagram images (stem_image_urls)
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run. Safe to run twice.
-- Needs 2026-11-19_06_stage12-ai-grading.sql applied.
--
-- ai_grade_reserve() is re-created so that a non-empty stem_image_urls NEVER refuses a question.
-- Every other rule is unchanged: audience, answer length, daily limit, per-question limit, global limits.
-- (The "has a text mark scheme" rule lives in the Edge Function and the website, not here, and also stays.)
-- Same signature, so existing grants and the Edge Function keep working.
-- ============================================================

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
