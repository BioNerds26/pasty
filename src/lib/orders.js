import { useEffect, useState } from "react";

import { PLANS, WHATSAPP_NUMBER, formatEgp, waDigits } from "./plan";
import { normalizeRef } from "./referral";
import { supabase } from "./supabase";

// Subscription orders (Stage 11 Part 3B). Everything here talks to the live Supabase functions:
//   subscription_plans (table), quote_order, create_subscription_order, cancel_my_order, my_referral_wallet.
// The database decides every price. The screen only shows what it returns.

export const MIN_FINAL_PRICE = 50; // EGP; the real value comes back from quote_order / my_referral_wallet

// Other parts of the app (Profile card, Billing, upgrade pop-up) listen for this so they all refresh together.
export const ORDERS_CHANGED = "pasty:orders-changed";
export const notifyOrdersChanged = () => window.dispatchEvent(new Event(ORDERS_CHANGED));

// A function that returns a row can come back as an object or as a one-item array
const oneRow = (data) => (Array.isArray(data) ? (data[0] ?? null) : (data ?? null));

/* ------------------------------ plans ------------------------------ */

// Plans from plan.js: shown while the database list is loading, and kept if it cannot be loaded.
const FALLBACK_PLANS = PLANS.map((p) => ({ ...p, friendDiscount: 0, fromDb: false }));

function fromRow(row) {
  const fallback = PLANS.find((p) => p.id === row.id || p.days === row.days);
  const days = Number(row.days) || fallback?.days || 30;
  const months = Math.max(1, Math.round(days / 30));
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price_egp),
    days,
    months,
    friendDiscount: Number(row.friend_discount_egp) || 0,
    period: fallback?.period ?? (months === 1 ? "/ month" : `/ ${months} months`),
    badge: fallback?.badge,
    best: Boolean(fallback?.best),
    fromDb: true,
  };
}

// Active plans from subscription_plans (ordered by sort_order). `enabled` waits until the pop-up is first opened.
export function useSubscriptionPlans(enabled = true) {
  const [state, setState] = useState({ plans: FALLBACK_PLANS, loaded: false });

  useEffect(() => {
    if (!enabled || state.loaded) return;
    let cancelled = false;
    supabase
      .from("subscription_plans")
      .select("id, name, price_egp, days, friend_discount_egp, sort_order")
      .order("sort_order", { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return;
        const rows = !error && Array.isArray(data) ? data.map(fromRow) : [];
        setState({ plans: rows.length ? rows : FALLBACK_PLANS, loaded: true });
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, state.loaded]);

  return state;
}

/* ------------------------------ quote ------------------------------ */

// Live price for a plan + optional invite code. Waits a moment after typing, and ignores answers that arrive late.
// quote: { list_price, friend_discount, code_valid, credit_available, credit_applied?, final_price, min_final_price, message_key }
export function useOrderQuote(planId, code, enabled = true) {
  const [state, setState] = useState({ quote: null, loading: false, error: false });

  useEffect(() => {
    if (!enabled || planId == null || planId === "") {
      setState({ quote: null, loading: false, error: false });
      return;
    }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: false }));
    const timer = setTimeout(async () => {
      const { data, error } = await supabase.rpc("quote_order", { p_plan: planId, p_code: normalizeRef(code) || null });
      if (cancelled) return;
      if (error) setState({ quote: null, loading: false, error: true });
      else setState({ quote: oneRow(data), loading: false, error: false });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [planId, code, enabled]);

  return state;
}

// How the quote splits up, always adding up to final_price.
export function quoteLines(q) {
  if (!q) return null;
  const list = Number(q.list_price) || 0;
  const final = Number(q.final_price) || 0;
  const friend = q.code_valid === true ? Math.max(0, Number(q.friend_discount) || 0) : 0;
  const credit = q.credit_applied != null && Number.isFinite(Number(q.credit_applied))
    ? Math.max(0, Number(q.credit_applied))
    : Math.max(0, list - friend - final);
  const min = Number(q.min_final_price) || MIN_FINAL_PRICE;
  return { list, friend, credit, final, min, atFloor: final <= min && friend + credit > 0 };
}

/* ------------------------------ orders ------------------------------ */

// Reads the database's order row (create_subscription_order uses order_id, my_referral_wallet uses id)
export function normalizeOrder(row) {
  if (!row) return null;
  return {
    id: row.order_id ?? row.id,
    ref: row.ref,
    plan_name: row.plan_name,
    final_price: Number(row.final_price),
    status: row.status ?? "pending",
  };
}

export async function createOrder(planId, code) {
  const { data, error } = await supabase.rpc("create_subscription_order", {
    p_plan: planId,
    p_code: normalizeRef(code) || null,
  });
  if (error) return { order: null, error };
  const order = normalizeOrder(oneRow(data));
  notifyOrdersChanged();
  return { order, error: order ? null : new Error("empty") };
}

export async function cancelOrder(orderId) {
  const { error } = await supabase.rpc("cancel_my_order", { p_order: orderId });
  if (!error) notifyOrdersChanged();
  return { error };
}

// { available_credit, reserved_credit, confirmed_friends, reward_per_friend, min_final_price, pending_order }
export async function fetchWallet() {
  const { data, error } = await supabase.rpc("my_referral_wallet");
  if (error) return null;
  const wallet = oneRow(data);
  return wallet && typeof wallet === "object" ? wallet : null;
}

// Wallet for the signed-in student; reloads when an order is created or cancelled anywhere in the app.
export function useWallet(enabled = true) {
  const [wallet, setWallet] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const bump = () => setVersion((n) => n + 1);
    window.addEventListener(ORDERS_CHANGED, bump);
    return () => window.removeEventListener(ORDERS_CHANGED, bump);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchWallet().then((w) => !cancelled && setWallet(w));
    return () => {
      cancelled = true;
    };
  }, [enabled, version]);

  return wallet;
}

// WhatsApp message to the owner with the student's username, plan, exact price and the 6-character order reference.
export function orderWhatsAppUrl(profile, order) {
  const digits = waDigits(WHATSAPP_NUMBER);
  if (!digits || !order) return null;
  const text = [
    "Hello! I have paid for Pasty Pro (Vodafone Cash / InstaPay).",
    "",
    `Username: ${profile?.username ?? ""}`,
    `Plan: ${order.plan_name ?? ""}`,
    `Price: ${formatEgp(order.final_price)}`,
    `Order ref: ${order.ref ?? ""}`,
    "",
    "My payment receipt is attached to this message.",
  ].join("\n");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
