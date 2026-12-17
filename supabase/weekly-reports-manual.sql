-- ============================================================
-- PASTY Step 6: manual weekly parent reports (admin only)
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- (If a "destructive operations" box appears, click Run query. It is expected.)
-- Safe to run twice, and safe if you already ran the older weekly-reports.sql.
-- Run phase5.sql and upgrade5.sql first if you have not already.
-- ============================================================

-- ------------------------------------------------------------
-- 1. THE "SENT THIS WEEK" LOG
--    One row per student per week. A week is identified by its Monday (Cairo time),
--    so each student can only be marked once per week.
-- ------------------------------------------------------------
create table if not exists public.weekly_reports_log (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.profiles(id) on delete cascade,
  week_start_date  date not null,
  questions_solved integer not null default 0,
  accuracy_percent integer not null default 0,
  status           text not null check (status in ('sent', 'failed')),
  sent_at          timestamptz not null default now(),
  error_message    text,
  unique (student_id, week_start_date)
);

create index if not exists idx_weekly_reports_recent
  on public.weekly_reports_log (sent_at desc);

alter table public.weekly_reports_log enable row level security;

-- Only admins can see and change the log (students never see it)
drop policy if exists "weekly log: own read" on public.weekly_reports_log;
drop policy if exists "weekly log: admin read" on public.weekly_reports_log;
drop policy if exists "weekly log: admin all" on public.weekly_reports_log;
create policy "weekly log: admin all" on public.weekly_reports_log
  for all to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

revoke all on public.weekly_reports_log from anon;
grant select, insert, update, delete on public.weekly_reports_log to authenticated;

-- ------------------------------------------------------------
-- 2. LAST-7-DAYS ACTIVITY FOR EVERY STUDENT (admin only)
--    "Last 7 days" = today and the 6 days before it, by Cairo time.
--    Marks are counted exactly like the student dashboard:
--      marks earned = marks_awarded (or full marks if the answer was simply correct),
--      marks available = the question's max_marks (multiple choice = 1).
--    Only students who answered something in the window appear in the result.
-- ------------------------------------------------------------
create or replace function public.admin_weekly_stats()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_tz    constant text := 'Africa/Cairo';
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_from  timestamptz;
  v_until timestamptz;
  v_week  date := date_trunc('week', now() at time zone 'Africa/Cairo')::date;  -- Monday
  v_rows  jsonb;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Admins only';
  end if;

  v_from  := ((v_today - 6)::timestamp) at time zone v_tz;
  v_until := ((v_today + 1)::timestamp) at time zone v_tz;

  with a as (
    select ua.user_id,
           ua.attempted_at,
           q.paper::text as paper,
           q.topic_id,
           m.max_marks,
           least(m.max_marks,
                 greatest(0, coalesce(ua.marks_awarded,
                                      case when ua.is_correct then m.max_marks else 0 end))) as got
      from public.user_answers ua
      join public.questions q on q.id = ua.question_id
      cross join lateral (
        select case when q.max_marks > 0 then q.max_marks::numeric else 1::numeric end as max_marks
      ) m
     where ua.attempted_at >= v_from
       and ua.attempted_at <  v_until
  ),
  tot as (
    select user_id,
           count(*)                                              as solved,
           sum(got)                                              as got,
           sum(max_marks)                                        as max_marks,
           count(distinct (attempted_at at time zone v_tz)::date) as active_days
      from a
     group by user_id
  ),
  byp as (
    select user_id,
           jsonb_agg(jsonb_build_object('paper', paper, 'solved', n, 'marks', g, 'max', mx) order by paper) as papers
      from (select user_id, paper, count(*) as n, sum(got) as g, sum(max_marks) as mx
              from a group by user_id, paper) s
     group by user_id
  ),
  -- every answer the student has ever given on a chapter, so a parent report can tell a chapter
  -- with a history behind it from one he answered twice this week. Added as a correlated count so
  -- the aggregate sees exactly the rows it saw before: the only change to the payload is one new
  -- field per topic, and the array is ordered so the output is the same on every call.
  byt as (
    select user_id,
           jsonb_agg(jsonb_build_object('topic_id', topic_id, 'solved', n, 'marks', g, 'max', mx,
                                        'all_time', (
                                          select count(*)
                                            from public.user_answers ua
                                            join public.questions q on q.id = ua.question_id
                                           where ua.user_id = s.user_id
                                             and q.topic_id = s.topic_id
                                        )) order by topic_id) as topics
      from (select user_id, topic_id, count(*) as n, sum(got) as g, sum(max_marks) as mx
              from a group by user_id, topic_id) s
     group by user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id',          tot.user_id,
           'solved',      tot.solved,
           'marks',       tot.got,
           'max_marks',   tot.max_marks,
           'active_days', tot.active_days,
           'papers',      coalesce(byp.papers, '[]'::jsonb),
           'topics',      coalesce(byt.topics, '[]'::jsonb)
         )), '[]'::jsonb)
    into v_rows
    from tot
    left join byp on byp.user_id = tot.user_id
    left join byt on byt.user_id = tot.user_id;

  return jsonb_build_object(
    'from',       to_char(v_today - 6, 'YYYY-MM-DD'),
    'to',         to_char(v_today,     'YYYY-MM-DD'),
    'week_start', to_char(v_week,      'YYYY-MM-DD'),
    'students',   v_rows
  );
end $$;

revoke all on function public.admin_weekly_stats() from public, anon;
grant execute on function public.admin_weekly_stats() to authenticated;

-- ------------------------------------------------------------
-- 3. SWITCH OFF THE OLD AUTOMATIC FRIDAY SENDER (only matters if you set it up)
--    Reports are now sent by you, by hand, from /admin. This quietly cancels the
--    old schedule if it exists, and does nothing if it never did.
-- ------------------------------------------------------------
do $$
begin
  perform cron.unschedule('send-weekly-parent-reports');
exception when others then
  null;
end $$;
