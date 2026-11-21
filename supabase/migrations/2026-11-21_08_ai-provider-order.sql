-- ============================================================
-- PASTY: AI grading provider priority order (Cerebras / Groq / Gemini)
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run. Safe to run twice.
-- Needs 2026-11-19_06_stage12-ai-grading.sql already applied.
--
--   1. ai_grading_settings.provider_order: comma list, default 'cerebras,groq,gemini'.
--   2. admin_update_ai_grading_settings(p_patch): same signature as before, now also accepts "provider_order".
--      Send only the keys you want to change: an old patch without provider_order keeps the saved order.
--      Allowed: 1..3 different names from cerebras, groq, gemini (spaces ignored, saved lower-case).
--   3. admin_ai_grading_overview(): settings now include provider_order.
-- Nothing else is touched. Students get no new permission.
-- ============================================================

alter table public.ai_grading_settings
  add column if not exists provider_order text not null default 'cerebras,groq,gemini';

-- ------------------------------------------------------------
-- Admin: change the settings (same checks as before + provider_order)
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
  v_order text;
  v_part  text;
  v_seen  text[] := '{}';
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
                 'per_question_daily_limit', 'global_daily_limit', 'global_per_minute_limit', 'provider_order') then
      raise exception 'Unknown setting: %', k;
    end if;
  end loop;

  if p_patch ? 'audience' then
    v_aud := p_patch ->> 'audience';
    if jsonb_typeof(p_patch -> 'audience') <> 'string' or v_aud not in ('off', 'admins_only', 'everyone') then
      raise exception 'audience must be off, admins_only or everyone';
    end if;
  end if;

  -- provider_order: comma list of 1..3 different providers from cerebras, groq, gemini. Key missing = unchanged.
  if p_patch ? 'provider_order' then
    if jsonb_typeof(p_patch -> 'provider_order') <> 'string' then
      raise exception 'provider_order must be text';
    end if;
    v_order := lower(regexp_replace(p_patch ->> 'provider_order', '\s', '', 'g'));
    if v_order = '' then
      raise exception 'provider_order cannot be empty';
    end if;
    foreach v_part in array string_to_array(v_order, ',') loop
      if v_part not in ('cerebras', 'groq', 'gemini') then
        raise exception 'provider_order: unknown provider %', v_part;
      end if;
      if v_part = any (v_seen) then
        raise exception 'provider_order: % is listed twice', v_part;
      end if;
      v_seen := v_seen || v_part;
    end loop;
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
    provider_order           = coalesce(v_order, provider_order),
    updated_at               = now()
  where id = 1
  returning * into s;

  return to_jsonb(s);
end $$;

revoke all on function public.admin_update_ai_grading_settings(jsonb) from public, anon;
grant execute on function public.admin_update_ai_grading_settings(jsonb) to authenticated;

-- ------------------------------------------------------------
-- Admin: the overview for /admin/ai-grading (settings now carry provider_order)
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
    'settings', to_jsonb(s) || jsonb_build_object('provider_order', coalesce(s.provider_order, 'cerebras,groq,gemini')),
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
