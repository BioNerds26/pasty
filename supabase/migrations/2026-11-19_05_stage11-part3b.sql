-- ============================================================
-- PASTY Stage 11 · Part 3B: subscription orders, referral discounts, welcome flow (database side)
-- Run ONCE: Supabase -> SQL Editor -> New query -> paste -> Run
-- Safe to run twice. Run the earlier files first (you already have them): upgrade5.sql, board-part2.sql and the four
-- files in supabase/migrations/ up to 2026-11-19_04_stage11-part3a.sql.
--
-- What this does, in plain English:
--   1. subscription_plans: the plans and prices (seeded from src/lib/plan.js). Everybody can read it. Only admins change it.
--   2. referral_settings: ONE row with two numbers the owner can change later: the reward for the code's owner
--      (50 EGP per confirmed friend purchase) and the minimum final price of an order (50 EGP).
--   3. subscription_orders: one row per "I want to subscribe" the student creates. All the maths (discounts, credit,
--      final price) is done by the functions below, never by the browser. Students can only READ their own orders.
--   4. referral_credits: the discount credit a student earns when a friend buys with their code and the admin confirms
--      the payment. A credit is 'available', 'reserved' (held by a pending order), 'used' or 'void'.
--      Credits are discounts only. They are never paid out as cash.
--   5. Functions the website calls:
--        quote_order()               -> shows the price breakdown (writes nothing)
--        create_subscription_order() -> creates the order and reserves the credit
--        cancel_my_order()           -> the student cancels their pending order (credit is released)
--        my_referral_wallet()        -> the student's credit, number of friends who subscribed, pending order
--        mark_onboarding_done()      -> the welcome pop-ups were seen
--        admin_confirm_order(), admin_cancel_order(), admin_orders() -> the admin "Orders" tab
--   6. profiles.onboarding_done: students who already exist are marked done, so only NEW students see the welcome pop-ups.
--   7. set_my_referral() is replaced: new codes now start with the student's username (letters), for example hamza2340.
--      Codes that already exist never change.
--   8. get_parent_report() is replaced: it returns exactly what it returned before, plus pending_order
--      (plan name, final price and order code of the student's latest pending order, or null).
--
-- MONEY RULES (the owner's final numbers)
--   - Friend discount (when a valid code of ANOTHER student is used): Monthly 50, 3-Month 50, Full Session 150 EGP.
--   - The code's owner earns a 50 EGP credit for every friend purchase CONFIRMED by the admin. Credits are used
--     automatically on the owner's next purchase and do not expire.
--   - No percentage cap. Only a floor: the final price never goes below 50 EGP (referral_settings). Credit that was not
--     needed stays available for the next purchase.
--   - A pending order RESERVES credit so two pending orders can never spend the same credit. Cancel = released.
--
-- What this does NOT do:
--   - It does not touch handle_new_user(), protect_profile_columns(), admin_extend_subscription(), any existing policy
--     or trigger, or supabase/supabase/growth-funnel.sql (old stray file, never run it).
--   - It gives students NO insert / update / delete on any new table, and NO update on profiles.onboarding_done.
-- ============================================================

-- ------------------------------------------------------------
-- 1. subscription_plans
-- ------------------------------------------------------------
create table if not exists public.subscription_plans (
  id                  text primary key,
  name                text    not null,
  price_egp           integer not null check (price_egp > 0),
  days                integer not null check (days between 1 and 400),
  friend_discount_egp integer not null default 0 check (friend_discount_egp >= 0),
  sort_order          integer not null default 0,
  is_active           boolean not null default true
);

-- Seed with the real plans (same ids, prices and days as PLANS in src/lib/plan.js).
-- "on conflict do nothing": running this file again never overwrites prices the owner changed later.
insert into public.subscription_plans (id, name, price_egp, days, friend_discount_egp, sort_order) values
  ('monthly', 'Monthly Plan',      500,   30,  50, 1),
  ('quarter', '3-Month Plan',      1300,  90,  50, 2),
  ('session', 'Full Session Plan', 1800, 180, 150, 3)
on conflict (id) do nothing;

alter table public.subscription_plans enable row level security;

revoke all on public.subscription_plans from public, anon, authenticated;
grant select on public.subscription_plans to anon, authenticated;
grant insert, update, delete on public.subscription_plans to authenticated;   -- the policy below limits writes to admins

drop policy if exists "plans read" on public.subscription_plans;
create policy "plans read" on public.subscription_plans
  for select to anon, authenticated
  using (true);

drop policy if exists "plans admin write" on public.subscription_plans;
create policy "plans admin write" on public.subscription_plans
  for all to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- ------------------------------------------------------------
-- 2. referral_settings (exactly one row, id = 1)
-- ------------------------------------------------------------
create table if not exists public.referral_settings (
  id                   integer primary key check (id = 1),
  referrer_reward_egp  integer not null default 50 check (referrer_reward_egp >= 0),
  min_final_price_egp  integer not null default 50 check (min_final_price_egp >= 0)
);

insert into public.referral_settings (id) values (1) on conflict (id) do nothing;

alter table public.referral_settings enable row level security;

revoke all on public.referral_settings from public, anon, authenticated;
grant select, update on public.referral_settings to authenticated;

drop policy if exists "settings read" on public.referral_settings;
create policy "settings read" on public.referral_settings
  for select to authenticated
  using (true);

drop policy if exists "settings admin write" on public.referral_settings;
create policy "settings admin write" on public.referral_settings
  for update to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- ------------------------------------------------------------
-- 3. subscription_orders
-- ------------------------------------------------------------
create table if not exists public.subscription_orders (
  id                 uuid primary key default gen_random_uuid(),
  ref                text not null unique check (ref ~ '^[A-Z0-9]{6}$'),       -- the order code the student quotes
  student_id         uuid not null references public.profiles(id) on delete cascade,
  plan_id            text not null references public.subscription_plans(id),
  list_price         integer not null check (list_price >= 0),
  referral_code_used text,
  friend_discount    integer not null default 0 check (friend_discount >= 0),
  credit_used        integer not null default 0 check (credit_used >= 0),
  final_price        integer not null check (final_price >= 0),
  status             text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  created_at         timestamptz not null default now(),
  paid_at            timestamptz,
  confirmed_by       uuid references public.profiles(id) on delete set null
);

create index if not exists subscription_orders_student_idx on public.subscription_orders (student_id, created_at desc);
create index if not exists subscription_orders_status_idx  on public.subscription_orders (status, created_at desc);

-- A student can have only ONE pending order at a time (creating a new one cancels the old one first)
create unique index if not exists subscription_orders_one_pending_per_student
  on public.subscription_orders (student_id)
  where status = 'pending';

alter table public.subscription_orders enable row level security;

revoke all on public.subscription_orders from public, anon, authenticated;
grant select on public.subscription_orders to authenticated;

drop policy if exists "orders own read" on public.subscription_orders;
create policy "orders own read" on public.subscription_orders
  for select to authenticated
  using (student_id = auth.uid());

drop policy if exists "orders admin read" on public.subscription_orders;
create policy "orders admin read" on public.subscription_orders
  for select to authenticated
  using (public.is_admin(auth.uid()));

-- ------------------------------------------------------------
-- 4. referral_credits
--    user_id = the student who EARNED the credit (the code's owner)
--    source_order_id = the friend's order that created it
--    reserved_order_id = the pending order that is holding it right now
-- ------------------------------------------------------------
create table if not exists public.referral_credits (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  source_order_id   uuid references public.subscription_orders(id) on delete set null,
  amount            integer not null check (amount > 0),
  status            text not null default 'available' check (status in ('available', 'reserved', 'used', 'void')),
  reserved_order_id uuid references public.subscription_orders(id) on delete set null,
  created_at        timestamptz not null default now(),
  used_at           timestamptz
);

create index if not exists referral_credits_user_idx     on public.referral_credits (user_id, status);
create index if not exists referral_credits_reserved_idx on public.referral_credits (reserved_order_id);
create index if not exists referral_credits_source_idx   on public.referral_credits (source_order_id);

alter table public.referral_credits enable row level security;

revoke all on public.referral_credits from public, anon, authenticated;
grant select on public.referral_credits to authenticated;

drop policy if exists "credits own read" on public.referral_credits;
create policy "credits own read" on public.referral_credits
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "credits admin read" on public.referral_credits;
create policy "credits admin read" on public.referral_credits
  for select to authenticated
  using (public.is_admin(auth.uid()));

-- ------------------------------------------------------------
-- 5. Internal helpers. Only the functions below call them: nobody on the website can.
-- ------------------------------------------------------------

-- A short order code: 6 capital letters/digits (no 0, O, 1, I), checked for collisions
create or replace function public.order_make_ref_internal()
returns text
language plpgsql
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
  tries     integer := 0;
begin
  loop
    tries := tries + 1;
    candidate := '';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
    end loop;
    exit when not exists (select 1 from public.subscription_orders o where o.ref = candidate);
    if tries >= 20 then
      raise exception 'Could not create an order code right now. Please try again.';
    end if;
  end loop;
  return candidate;
end $$;

-- Give back every credit a pending order was holding
create or replace function public.order_release_credits_internal(p_order uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.referral_credits
     set status = 'available', reserved_order_id = null
   where reserved_order_id = p_order
     and status = 'reserved';
$$;

-- Hold p_amount of the student's available credit for an order (oldest first). A credit that is bigger than what is
-- still needed is split: the needed part is reserved and the rest stays available.
create or replace function public.order_reserve_credits_internal(p_uid uuid, p_order uuid, p_amount integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  remaining integer := coalesce(p_amount, 0);
  r         public.referral_credits%rowtype;
begin
  if remaining <= 0 then
    return;
  end if;

  for r in
    select * from public.referral_credits c
     where c.user_id = p_uid and c.status = 'available'
     order by c.created_at, c.id
     for update
  loop
    exit when remaining <= 0;
    if r.amount <= remaining then
      update public.referral_credits
         set status = 'reserved', reserved_order_id = p_order
       where id = r.id;
      remaining := remaining - r.amount;
    else
      update public.referral_credits
         set amount = remaining, status = 'reserved', reserved_order_id = p_order
       where id = r.id;
      insert into public.referral_credits (user_id, source_order_id, amount, status, created_at)
      values (r.user_id, r.source_order_id, r.amount - remaining, 'available', r.created_at);
      remaining := 0;
    end if;
  end loop;

  if remaining > 0 then
    raise exception 'Your credit changed while the order was being created. Please try again.';
  end if;
end $$;

-- THE price calculation. Everything (quote and order) goes through this one function.
-- Inputs come from the database (plan, code owner, credits, settings), never from the browser.
-- Returns the numbers plus owner_id / owner_code (the internal callers need them; quote_order does not return them).
create or replace function public.order_quote_internal(p_uid uuid, p_plan text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan       public.subscription_plans%rowtype;
  v_reward     integer := 50;
  v_min        integer := 50;
  wanted       text := nullif(lower(trim(coalesce(p_code, ''))), '');
  v_owner_id   uuid;
  v_owner_code text;
  v_code_valid boolean := null;
  v_key        text := null;
  v_wanted_fd  integer := 0;
  v_min_eff    integer;
  v_after      integer;
  v_friend     integer;
  v_cap        integer;
  v_available  integer;
  v_credit     integer;
begin
  select * into v_plan from public.subscription_plans where id = p_plan and is_active;
  if not found then
    raise exception 'Unknown plan.';
  end if;

  select s.referrer_reward_egp, s.min_final_price_egp into v_reward, v_min
    from public.referral_settings s where s.id = 1;
  v_min := coalesce(v_min, 50);

  -- The code (optional)
  if wanted is not null then
    select p.id, p.referral_code into v_owner_id, v_owner_code
      from public.profiles p
     where lower(p.referral_code) = wanted
     limit 1;
    if not found then
      v_code_valid := false; v_key := 'code_invalid';
    elsif v_owner_id = p_uid then
      v_code_valid := false; v_key := 'code_own'; v_owner_id := null; v_owner_code := null;
    else
      v_code_valid := true;  v_key := 'code_ok';
      v_wanted_fd := v_plan.friend_discount_egp;
    end if;
  end if;
  if v_code_valid is distinct from true then
    v_owner_id := null; v_owner_code := null;
  end if;

  -- Credit the student can use: available now, plus what their own pending order is holding
  -- (creating a new order cancels the old one first, which releases it)
  select coalesce(sum(c.amount), 0)::integer into v_available
    from public.referral_credits c
   where c.user_id = p_uid
     and (c.status = 'available'
          or (c.status = 'reserved'
              and exists (select 1 from public.subscription_orders o
                           where o.id = c.reserved_order_id and o.student_id = p_uid and o.status = 'pending')));

  v_min_eff := least(v_min, v_plan.price_egp);                       -- a cheap plan is never made more expensive
  v_after   := greatest(v_plan.price_egp - v_wanted_fd, v_min_eff);  -- after the friend discount, not below the floor
  v_friend  := v_plan.price_egp - v_after;
  v_cap     := greatest(v_after - v_min_eff, 0);                     -- how much credit can still be used
  v_credit  := least(v_available, v_cap);

  return jsonb_build_object(
    'plan_id',          v_plan.id,
    'plan_name',        v_plan.name,
    'plan_days',        v_plan.days,
    'list_price',       v_plan.price_egp,
    'friend_discount',  v_friend,
    'credit_applied',   v_credit,
    'final_price',      v_after - v_credit,
    'min_final_price',  v_min_eff,
    'credit_available', v_available,
    'code_valid',       v_code_valid,
    'message_key',      v_key,
    'owner_id',         v_owner_id,
    'owner_code',       v_owner_code
  );
end $$;

revoke all on function public.order_make_ref_internal()                          from public, anon, authenticated;
revoke all on function public.order_release_credits_internal(uuid)               from public, anon, authenticated;
revoke all on function public.order_reserve_credits_internal(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.order_quote_internal(uuid, text, text)             from public, anon, authenticated;

-- ------------------------------------------------------------
-- 6. quote_order(): "what would I pay?" Logged-in users only. Writes nothing.
--    The website calls: supabase.rpc('quote_order', { p_plan: 'monthly', p_code: 'hamza2340' })
--    Returns { plan_id, plan_name, list_price, friend_discount, credit_applied, final_price, min_final_price,
--              credit_available, code_valid (true / false / null when no code), message_key }
--    message_key: null | 'code_ok' | 'code_invalid' | 'code_own'
-- ------------------------------------------------------------
create or replace function public.quote_order(p_plan text, p_code text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  q   jsonb;
begin
  if uid is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;
  q := public.order_quote_internal(uid, p_plan, p_code);
  return q - 'owner_id' - 'owner_code' - 'plan_days';
end $$;

revoke all on function public.quote_order(text, text) from public, anon;
grant execute on function public.quote_order(text, text) to authenticated;

-- ------------------------------------------------------------
-- 7. create_subscription_order(): make the order (students only)
--    Recomputes EVERYTHING itself: the only things it takes from the website are the plan id and the code.
--    - at most 10 new orders per student per 24 hours
--    - the student's previous pending order is cancelled first (its credit is released)
--    - a code that is invalid or the student's own is refused (nothing is changed)
--    - credit is reserved, down to the minimum final price
--    Returns { order_id, ref, plan_id, plan_name, list_price, friend_discount, credit_used, final_price,
--              referral_code_used, status }
-- ------------------------------------------------------------
create or replace function public.create_subscription_order(p_plan text, p_code text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid        uuid := auth.uid();
  v_role     text;
  v_tier     text;
  v_exp      timestamptz;
  q          jsonb;
  v_order    public.subscription_orders%rowtype;
  v_old      uuid;
begin
  if uid is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;

  select p.role::text, p.subscription_tier, p.subscription_expires_at
    into v_role, v_tier, v_exp
    from public.profiles p where p.id = uid;
  if not found or v_role is distinct from 'student' then
    raise exception 'Only students can create an order.' using errcode = '42501';
  end if;

  if v_tier = 'pro' and v_exp is null then
    raise exception 'Your account already has unlimited Pro. No payment is needed.' using errcode = '22023';
  end if;

  -- One call at a time per student, so two quick taps cannot create two orders or spend the same credit twice
  perform pg_advisory_xact_lock(hashtextextended('order:' || uid::text, 0));

  if (select count(*) from public.subscription_orders o
       where o.student_id = uid and o.created_at > now() - interval '24 hours') >= 10 then
    raise exception 'Too many orders today. Please try again tomorrow.' using errcode = '54000';
  end if;

  -- Cancel the previous pending order and release its credit
  for v_old in
    select o.id from public.subscription_orders o
     where o.student_id = uid and o.status = 'pending' for update
  loop
    update public.subscription_orders set status = 'cancelled' where id = v_old;
    perform public.order_release_credits_internal(v_old);
  end loop;

  q := public.order_quote_internal(uid, p_plan, p_code);

  if nullif(trim(coalesce(p_code, '')), '') is not null then
    if q->>'message_key' = 'code_own' then
      raise exception 'You cannot use your own referral code.' using errcode = '22023';
    elsif q->>'message_key' = 'code_invalid' then
      raise exception 'That referral code is not valid.' using errcode = '22023';
    end if;
  end if;

  insert into public.subscription_orders
         (ref, student_id, plan_id, list_price, referral_code_used, friend_discount, credit_used, final_price)
  values (public.order_make_ref_internal(), uid, q->>'plan_id', (q->>'list_price')::integer,
          q->>'owner_code', (q->>'friend_discount')::integer, (q->>'credit_applied')::integer,
          (q->>'final_price')::integer)
  returning * into v_order;

  perform public.order_reserve_credits_internal(uid, v_order.id, v_order.credit_used);

  return jsonb_build_object(
    'order_id',           v_order.id,
    'ref',                v_order.ref,
    'plan_id',            v_order.plan_id,
    'plan_name',          q->>'plan_name',
    'list_price',         v_order.list_price,
    'friend_discount',    v_order.friend_discount,
    'credit_used',        v_order.credit_used,
    'final_price',        v_order.final_price,
    'referral_code_used', v_order.referral_code_used,
    'status',             v_order.status
  );
end $$;

revoke all on function public.create_subscription_order(text, text) from public, anon;
grant execute on function public.create_subscription_order(text, text) to authenticated;

-- ------------------------------------------------------------
-- 8. cancel_my_order(): the student cancels their OWN pending order. The credit it held is released.
-- ------------------------------------------------------------
create or replace function public.cancel_my_order(p_order uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  v_order public.subscription_orders%rowtype;
begin
  if uid is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('order:' || uid::text, 0));

  select * into v_order from public.subscription_orders o
   where o.id = p_order and o.student_id = uid
   for update;
  if not found then
    raise exception 'Order not found.';
  end if;

  if v_order.status <> 'pending' then
    return jsonb_build_object('changed', false, 'status', v_order.status);
  end if;

  update public.subscription_orders set status = 'cancelled' where id = v_order.id;
  perform public.order_release_credits_internal(v_order.id);
  return jsonb_build_object('changed', true, 'status', 'cancelled');
end $$;

revoke all on function public.cancel_my_order(uuid) from public, anon;
grant execute on function public.cancel_my_order(uuid) to authenticated;

-- ------------------------------------------------------------
-- 9. admin_confirm_order(): "the money arrived" (admins only)
--    - the order must be pending. A second call changes nothing (it says changed = false).
--    - adds the plan's days with admin_extend_subscription() (same behaviour as the +1 Month buttons).
--      If the student has unlimited Pro, it stops with a clear message and changes nothing.
--    - the credit the order was holding becomes 'used'
--    - the order becomes 'paid' (paid_at, confirmed_by)
--    - if the order used a code that belongs to ANOTHER student, that student gets ONE new 'available' credit
--      of referral_settings.referrer_reward_egp
-- ------------------------------------------------------------
create or replace function public.admin_confirm_order(p_order uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order    public.subscription_orders%rowtype;
  v_days     integer;
  v_tier     text;
  v_exp      timestamptz;
  v_sub      jsonb;
  v_owner    uuid;
  v_reward   integer := 0;
  v_given    integer := 0;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Admins only';
  end if;

  select * into v_order from public.subscription_orders o where o.id = p_order for update;
  if not found then
    raise exception 'Order not found.';
  end if;

  if v_order.status = 'paid' then
    return jsonb_build_object('changed', false, 'status', 'paid', 'ref', v_order.ref, 'message', 'Already confirmed. Nothing was changed.');
  end if;
  if v_order.status <> 'pending' then
    raise exception 'This order was cancelled. Ask the student to create a new order.';
  end if;

  select p.subscription_tier, p.subscription_expires_at into v_tier, v_exp
    from public.profiles p where p.id = v_order.student_id;
  if not found then
    raise exception 'Student not found.';
  end if;
  if v_tier = 'pro' and v_exp is null then
    raise exception 'Cannot confirm: this student has unlimited Pro, so adding days would shorten it. Use Set Free first, or cancel this order.';
  end if;

  select pl.days into v_days from public.subscription_plans pl where pl.id = v_order.plan_id;
  v_sub := public.admin_extend_subscription(v_order.student_id, v_days);

  update public.referral_credits
     set status = 'used', used_at = now()
   where reserved_order_id = v_order.id and status = 'reserved';

  update public.subscription_orders
     set status = 'paid', paid_at = now(), confirmed_by = auth.uid()
   where id = v_order.id;

  -- The reward for the code's owner (once per order: the order is now 'paid', and we also check for an existing credit)
  if v_order.referral_code_used is not null then
    select p.id into v_owner from public.profiles p
     where lower(p.referral_code) = lower(v_order.referral_code_used) and p.id <> v_order.student_id
     limit 1;
    select coalesce(s.referrer_reward_egp, 0) into v_reward from public.referral_settings s where s.id = 1;
    if v_owner is not null and v_reward > 0
       and not exists (select 1 from public.referral_credits c where c.source_order_id = v_order.id) then
      insert into public.referral_credits (user_id, source_order_id, amount, status)
      values (v_owner, v_order.id, v_reward, 'available');
      v_given := v_reward;
    end if;
  end if;

  return jsonb_build_object(
    'changed',                 true,
    'status',                  'paid',
    'ref',                     v_order.ref,
    'days_added',              v_days,
    'subscription_expires_at', v_sub->>'subscription_expires_at',
    'credit_consumed',         v_order.credit_used,
    'referrer_credit_created', v_given
  );
end $$;

revoke all on function public.admin_confirm_order(uuid) from public, anon;
grant execute on function public.admin_confirm_order(uuid) to authenticated;

-- ------------------------------------------------------------
-- 10. admin_cancel_order(): cancel a PENDING order (admins only). Its credit is released.
-- ------------------------------------------------------------
create or replace function public.admin_cancel_order(p_order uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.subscription_orders%rowtype;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Admins only';
  end if;

  select * into v_order from public.subscription_orders o where o.id = p_order for update;
  if not found then
    raise exception 'Order not found.';
  end if;
  if v_order.status = 'paid' then
    raise exception 'A paid order cannot be cancelled.';
  end if;
  if v_order.status = 'cancelled' then
    return jsonb_build_object('changed', false, 'status', 'cancelled');
  end if;

  update public.subscription_orders set status = 'cancelled' where id = v_order.id;
  perform public.order_release_credits_internal(v_order.id);
  return jsonb_build_object('changed', true, 'status', 'cancelled');
end $$;

revoke all on function public.admin_cancel_order(uuid) from public, anon;
grant execute on function public.admin_cancel_order(uuid) to authenticated;

-- ------------------------------------------------------------
-- 11. admin_orders(): the admin "Orders" tab (admins only). Newest first, at most 500.
--     p_status = 'pending' | 'paid' | 'cancelled' | null (all)
-- ------------------------------------------------------------
create or replace function public.admin_orders(p_status text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Admins only';
  end if;
  if p_status is not null and p_status not in ('pending', 'paid', 'cancelled') then
    raise exception 'Unknown status.';
  end if;

  return coalesce(
    (
      select jsonb_agg(x.row order by x.created_at desc)
        from (
          select o.created_at,
                 jsonb_build_object(
                   'id',                  o.id,
                   'ref',                 o.ref,
                   'status',              o.status,
                   'student_id',          o.student_id,
                   'full_name',           p.full_name,
                   'username',            p.username,
                   'board',               p.board::text,
                   'parent_phone',        p.parent_phone,
                   'plan_id',             o.plan_id,
                   'plan_name',           pl.name,
                   'list_price',          o.list_price,
                   'friend_discount',     o.friend_discount,
                   'credit_used',         o.credit_used,
                   'final_price',         o.final_price,
                   'referral_code_used',  o.referral_code_used,
                   'code_owner_username', (select q.username from public.profiles q
                                            where lower(q.referral_code) = lower(o.referral_code_used) limit 1),
                   'created_at',          o.created_at,
                   'paid_at',             o.paid_at
                 ) as row
            from public.subscription_orders o
            join public.profiles p on p.id = o.student_id
            join public.subscription_plans pl on pl.id = o.plan_id
           where p_status is null or o.status = p_status
           order by o.created_at desc
           limit 500
        ) x
    ),
    '[]'::jsonb
  );
end $$;

revoke all on function public.admin_orders(text) from public, anon;
grant execute on function public.admin_orders(text) to authenticated;

-- ------------------------------------------------------------
-- 12. my_referral_wallet(): the student's own numbers. Never returns another student's name.
--     { available_credit, reserved_credit, confirmed_friends, reward_per_friend, min_final_price,
--       pending_order: { id, ref, plan_id, plan_name, list_price, friend_discount, credit_used, final_price, status } | null }
-- ------------------------------------------------------------
create or replace function public.my_referral_wallet()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid        uuid := auth.uid();
  v_code     text;
  v_avail    integer;
  v_reserved integer;
  v_friends  integer := 0;
  v_reward   integer := 50;
  v_min      integer := 50;
  v_pending  jsonb;
begin
  if uid is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;

  select p.referral_code into v_code from public.profiles p where p.id = uid;

  select coalesce(sum(c.amount) filter (where c.status = 'available'), 0)::integer,
         coalesce(sum(c.amount) filter (where c.status = 'reserved'), 0)::integer
    into v_avail, v_reserved
    from public.referral_credits c where c.user_id = uid;

  if v_code is not null then
    select count(*)::integer into v_friends
      from public.subscription_orders o
     where o.status = 'paid' and o.student_id <> uid and lower(o.referral_code_used) = lower(v_code);
  end if;

  select s.referrer_reward_egp, s.min_final_price_egp into v_reward, v_min
    from public.referral_settings s where s.id = 1;

  select jsonb_build_object(
           'id', o.id, 'ref', o.ref, 'plan_id', o.plan_id, 'plan_name', pl.name,
           'list_price', o.list_price, 'friend_discount', o.friend_discount,
           'credit_used', o.credit_used, 'final_price', o.final_price, 'status', o.status)
    into v_pending
    from public.subscription_orders o
    join public.subscription_plans pl on pl.id = o.plan_id
   where o.student_id = uid and o.status = 'pending'
   order by o.created_at desc
   limit 1;

  return jsonb_build_object(
    'available_credit',  v_avail,
    'reserved_credit',   v_reserved,
    'confirmed_friends', v_friends,
    'reward_per_friend', coalesce(v_reward, 50),
    'min_final_price',   coalesce(v_min, 50),
    'pending_order',     v_pending
  );
end $$;

revoke all on function public.my_referral_wallet() from public, anon;
grant execute on function public.my_referral_wallet() to authenticated;

-- ------------------------------------------------------------
-- 13. profiles.onboarding_done + mark_onboarding_done()
--     Adding the column with default TRUE marks every student who exists today as done (so they never see the
--     welcome pop-ups). Then the default is switched to FALSE for students created from now on.
--     Running this file again does not touch anybody (the column already exists).
--     There is NO "grant update" on the column: only mark_onboarding_done() can set it.
-- ------------------------------------------------------------
alter table public.profiles add column if not exists onboarding_done boolean not null default true;
alter table public.profiles alter column onboarding_done set default false;

create or replace function public.mark_onboarding_done()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;
  update public.profiles set onboarding_done = true where id = auth.uid();
end $$;

revoke all on function public.mark_onboarding_done() from public, anon;
grant execute on function public.mark_onboarding_done() to authenticated;

-- ------------------------------------------------------------
-- 14. set_my_referral(): same name, same input, same answer shape. Only the way a NEW code is built changes:
--     the first Latin word (2+ letters) of the username, else of the full name, else 'pasty', then 4 random digits
--     (hamza2340). Existing codes are never changed. The invite-code part (b) is exactly as before.
-- ------------------------------------------------------------
create or replace function public.set_my_referral(p_referred_by text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid        uuid := auth.uid();
  my_name    text;
  my_user    text;
  my_code    text;
  my_ref     text;
  base       text;
  candidate  text;
  tries      integer := 0;
  wanted     text := nullif(lower(trim(coalesce(p_referred_by, ''))), '');
  owner_code text;
  valid      boolean := null;
begin
  if uid is null then
    raise exception 'You must be logged in.' using errcode = '28000';
  end if;

  -- Lock my own row so two quick calls cannot both create a code
  select full_name, username, referral_code, referred_by
    into my_name, my_user, my_code, my_ref
    from public.profiles
   where id = uid
   for update;

  if not found then
    raise exception 'Profile not found.';
  end if;

  -- (a) Give me a personal code if I do not have one yet
  if my_code is null or trim(my_code) = '' then
    base := lower((regexp_match(coalesce(my_user, ''), '[a-zA-Z]{2,}'))[1]);
    if base is null or base = '' then
      base := lower((regexp_match(coalesce(my_name, ''), '[a-zA-Z]{2,}'))[1]);
    end if;
    if base is null or base = '' then
      base := 'pasty';
    end if;
    base := left(base, 12);

    loop
      tries := tries + 1;
      candidate := base || lpad(floor(random() * 10000)::integer::text, 4, '0');
      begin
        update public.profiles set referral_code = candidate where id = uid;
        my_code := candidate;
        exit;
      exception when unique_violation then
        -- somebody already has this code: try another one (up to 10 times)
        if tries >= 10 then
          raise exception 'Could not create a referral code right now. Please try again.';
        end if;
      end;
    end loop;
  end if;

  -- (b) Record who invited me, but only once, and only for a real code that is not my own.
  if wanted is not null then
    if my_ref is not null then
      valid := (lower(my_ref) = wanted);   -- already have an inviter: only "true" if it is the same code
    else
      select referral_code
        into owner_code
        from public.profiles
       where lower(referral_code) = wanted
         and id <> uid
       limit 1;

      if owner_code is not null and lower(owner_code) <> lower(my_code) then
        update public.profiles set referred_by = owner_code where id = uid;
        my_ref := owner_code;
        valid := true;
      else
        valid := false;
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'referral_code',  my_code,
    'referred_by',    my_ref,
    'referral_valid', valid
  );
end $$;

revoke all on function public.set_my_referral(text) from public, anon;
grant execute on function public.set_my_referral(text) to authenticated;

-- ------------------------------------------------------------
-- 15. get_parent_report(): everything it returned before (first_name, board, generated_at, expires_at, ref, is_pro,
--     snapshot) PLUS pending_order = { plan_name, final_price, ref } for the student's latest pending order, or null.
--     Still works without login. Still returns null for a wrong, expired or stopped link. Still NEVER returns phone
--     numbers, username, last name, school, email or the student id (the order has no student id in this answer).
-- ------------------------------------------------------------
create or replace function public.get_parent_report(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row     public.parent_report_shares%rowtype;
  v_name    text;
  v_board   text;
  v_pending jsonb;
begin
  -- Quick refusal for things that cannot be a real token
  if p_token is null or length(p_token) < 16 or length(p_token) > 64 then
    return null;
  end if;

  -- Find a working link and count the view in one step
  update public.parent_report_shares s
     set view_count      = s.view_count + 1,
         first_viewed_at = coalesce(s.first_viewed_at, now()),
         last_viewed_at  = now()
   where s.token = p_token
     and s.revoked_at is null
     and s.expires_at > now()
  returning * into v_row;

  if not found then
    return null;
  end if;

  select p.full_name, p.board::text
    into v_name, v_board
    from public.profiles p
   where p.id = v_row.student_id;

  select jsonb_build_object('plan_name', pl.name, 'final_price', o.final_price, 'ref', o.ref)
    into v_pending
    from public.subscription_orders o
    join public.subscription_plans pl on pl.id = o.plan_id
   where o.student_id = v_row.student_id and o.status = 'pending'
   order by o.created_at desc
   limit 1;

  return jsonb_build_object(
    'first_name',    coalesce(split_part(trim(coalesce(v_name, '')), ' ', 1), ''),
    'board',         v_board,
    'generated_at',  v_row.updated_at,
    'expires_at',    v_row.expires_at,
    'ref',           upper(left(v_row.token, 6)),
    'is_pro',        public.has_premium(v_row.student_id),
    'snapshot',      v_row.snapshot,
    'pending_order', v_pending
  );
end $$;

revoke all on function public.get_parent_report(text) from public;
grant execute on function public.get_parent_report(text) to anon, authenticated;

-- Make the API notice the new tables and functions straight away
notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- 16. HOW TO TEST (optional, nothing is saved)
--     In the SQL Editor, remove the two dashes at the start of each line of ONE test, select all and Run.
--     Every test ends with "rollback" (or an intentional error), so nothing is changed.
--     Do ONE test at a time (an error stops the rest of that run).
--     Replace STUDENT_A_UUID and STUDENT_B_UUID with two different normal (non-admin, role student) students' ids
--     (Table Editor -> profiles -> id) and ADMIN_UUID with an admin's id.
--     Tests that need credit put a few credits into the table for the length of the test only
--     (the SQL Editor is allowed to write to it; students are not).
--     Students A and B must both have a referral_code (open any student's Profile once, or run
--     select set_my_referral() as that student). Replace A_CODE with student A's code. Student B must not have unlimited Pro.
-- ------------------------------------------------------------

-- Test A: a student cannot INSERT, UPDATE or DELETE orders or credits, and cannot read another student's orders.
--   Run each of the first four alone. Expected for each: error "permission denied for table ..."
--   The last one expects other_orders_visible = 0
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- insert into public.subscription_orders (ref, student_id, plan_id, list_price, final_price) values ('HACKED', 'STUDENT_A_UUID', 'monthly', 500, 0);
-- rollback;
--
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- update public.subscription_orders set final_price = 0;
-- rollback;
--
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- insert into public.referral_credits (user_id, amount) values ('STUDENT_A_UUID', 100000);
-- rollback;
--
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- delete from public.referral_credits;
-- rollback;
--
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_B_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.create_subscription_order('monthly');
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- select (select count(*) from public.subscription_orders where student_id = 'STUDENT_B_UUID') as other_orders_visible,
--        (select count(*) from public.referral_credits where user_id = 'STUDENT_B_UUID')       as other_credits_visible;
-- rollback;

-- Test B: the website cannot influence a price. The only inputs are the plan id and the code; an unknown plan is refused;
--   a student cannot change onboarding_done or their own plan directly.
--   Expected: price_500 = 500, and the two errors "Unknown plan." and "permission denied for table profiles"
--   (run the last two lines of this block, one at a time, to see the errors)
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select (public.create_subscription_order('monthly')->>'list_price')::int as price_500;
-- rollback;
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.create_subscription_order('free-please');
-- rollback;
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- update public.profiles set onboarding_done = true where id = 'STUDENT_A_UUID';
-- rollback;

-- Test C: your own code is refused, an unknown code is refused, a friend's code gives the friend discount.
--   Expected: own = code_own, bad = code_invalid, ok = code_ok with friend_discount 50 and final_price 450 (Monthly list 500)
--   and the last statement fails with "You cannot use your own referral code."
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_B_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.quote_order('monthly', 'A_CODE')           as ok;
-- select (public.quote_order('monthly', 'no-such-code-xyz')->>'message_key') as bad;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- select (public.quote_order('monthly', 'A_CODE')->>'message_key') as own;
-- select public.create_subscription_order('monthly', 'A_CODE');
-- rollback;

-- Test D: the minimum final price. Student A is given 10 credits of 50 EGP (500 EGP in total), then orders the Monthly plan
--   (list 500). Expected: credit_used = 450, final_price = 50, and 50 EGP stays available.
-- begin;
-- insert into public.referral_credits (user_id, amount) select 'STUDENT_A_UUID', 50 from generate_series(1, 10);
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.create_subscription_order('monthly') as the_order;
-- select (public.my_referral_wallet()->>'available_credit') as still_available;     -- 50
-- select (public.my_referral_wallet()->>'reserved_credit')  as held_by_order;       -- 450
-- rollback;

-- Test E: confirming twice credits the referrer once, and gives the buyer the days.
--   Student B buys the Monthly plan with student A's code. The admin confirms twice.
--   Expected: first call changed = true, referrer_credit_created = 50; second call changed = false;
--   a_credits = 1 (one 50 EGP credit for A), b_days_left about 30.
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_B_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.create_subscription_order('monthly', 'A_CODE') as the_order;
-- reset role;
-- select set_config('request.jwt.claims', '{"sub":"ADMIN_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.admin_confirm_order((select id from public.subscription_orders where student_id = 'STUDENT_B_UUID' and status = 'pending')) as first_call;
-- select public.admin_confirm_order((select id from public.subscription_orders where student_id = 'STUDENT_B_UUID' and status = 'paid' order by created_at desc limit 1)) as second_call;
-- reset role;
-- select (select count(*) from public.referral_credits where user_id = 'STUDENT_A_UUID' and amount = 50 and status = 'available') as a_credits,
--        (select subscription_expires_at - now() from public.profiles where id = 'STUDENT_B_UUID') as b_days_left;
-- rollback;

-- Test F: cancelling releases the credit. Expected: held = 450 before, then available 500 and held 0 after cancel.
-- begin;
-- insert into public.referral_credits (user_id, amount) select 'STUDENT_A_UUID', 50 from generate_series(1, 10);
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.create_subscription_order('monthly');
-- select public.my_referral_wallet()->>'reserved_credit' as held;
-- select public.cancel_my_order((select id from public.subscription_orders where student_id = 'STUDENT_A_UUID' and status = 'pending'));
-- select public.my_referral_wallet()->>'available_credit' as available_after, public.my_referral_wallet()->>'reserved_credit' as held_after;
-- rollback;

-- Test G: a student cannot confirm or cancel orders. Expected for each: error "Admins only"
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.admin_confirm_order(gen_random_uuid());
-- rollback;
-- begin;
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.admin_cancel_order(gen_random_uuid());
-- rollback;

-- Test H: a visitor (not logged in) can read the plans but not orders or credits.
--   Expected: the plans (3 rows), then two errors "permission denied for table ..."
-- begin;
-- set local role anon;
-- select id, name, price_egp, friend_discount_egp from public.subscription_plans order by sort_order;
-- rollback;
-- begin;
-- set local role anon;
-- select count(*) from public.subscription_orders;
-- rollback;
-- begin;
-- set local role anon;
-- select count(*) from public.referral_credits;
-- rollback;

-- Test I: new referral codes. Expected: the code starts with the Latin letters of the username (for example hamza2340),
--   and a student who already has a code keeps it. (Clears A's code for the test only.)
-- begin;
-- update public.profiles set referral_code = null where id = 'STUDENT_A_UUID';
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.set_my_referral() as new_code, (select username from public.profiles where id = 'STUDENT_A_UUID') as username;
-- select public.set_my_referral() as same_code_again;
-- rollback;

-- Test J: the parent report shows the pending order and still has no private data. Expected:
--   pending_order = { plan_name, final_price, ref }, leaks = false
-- begin;
-- update public.parent_report_shares set revoked_at = now() where student_id = 'STUDENT_A_UUID' and revoked_at is null;
-- insert into public.parent_report_shares (student_id, token, snapshot)
-- values ('STUDENT_A_UUID', 'TESTTOKEN0123456789ABCDEF012345', '{"version":1,"totals":{"answered":5}}');
-- select set_config('request.jwt.claims', '{"sub":"STUDENT_A_UUID","role":"authenticated"}', true);
-- set local role authenticated;
-- select public.create_subscription_order('quarter');
-- reset role;
-- set local role anon;
-- select public.get_parent_report('TESTTOKEN0123456789ABCDEF012345') as report,
--        public.get_parent_report('TESTTOKEN0123456789ABCDEF012345')::text ~* '(phone|username|school|email|student_id)' as leaks;
-- select k as keys from jsonb_object_keys(public.get_parent_report('TESTTOKEN0123456789ABCDEF012345')) k order by k;
-- rollback;
