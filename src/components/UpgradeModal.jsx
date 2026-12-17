import { useEffect, useRef, useState } from "react";
import { Check, Copy, Crown, LoaderCircle, MessageCircle } from "lucide-react";

import { useAuth } from "../lib/auth";
import { copyText } from "../lib/clipboard";
import {
  cancelOrder,
  createOrder,
  normalizeOrder,
  orderWhatsAppUrl,
  quoteLines,
  useOrderQuote,
  useSubscriptionPlans,
  useWallet,
} from "../lib/orders";
import { usePilot } from "../lib/maintenance";
import { useParentInvite } from "../lib/parentInvite";
import { PLAN_FEATURES, INSTAPAY_NUMBER, VODAFONE_CASH_NUMBER, formatDate, formatEgp } from "../lib/plan";
import { normalizeRef } from "../lib/referral";
import { cx } from "../lib/utils";
import Modal from "./Modal";
import PilotCard from "./PilotCard";

const defaultPlanId = (plans) => (plans.find((p) => p.best) ?? plans[0])?.id;

function PlanCard({ plan, selected, onSelect }) {
  const perMonth = plan.months > 1 ? Math.round(plan.price / plan.months) : null;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={() => onSelect(plan.id)}
      className={cx(
        "relative flex flex-col rounded-2xl border p-4 text-left transition active:scale-[0.99]",
        selected
          ? "border-primary bg-accent ring-2 ring-primary/40"
          : plan.best
            ? "border-primary/70 bg-card shadow-lg shadow-primary/25 hover:border-primary"
            : "border-border bg-card hover:border-primary/60",
        plan.best && "sm:-my-1 sm:py-5"
      )}
    >
      {plan.badge && (
        <span
          className={cx(
            "mb-2 inline-flex w-fit items-center rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none",
            plan.best ? "bg-primary text-primary-foreground" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
          )}
        >
          {plan.badge}
        </span>
      )}
      <span className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold">{plan.name}</span>
        <span
          aria-hidden="true"
          className={cx(
            "flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition",
            selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"
          )}
        >
          {selected && <Check className="size-3" strokeWidth={4} />}
        </span>
      </span>
      <span className="mt-2 text-2xl font-bold tracking-tight">{formatEgp(plan.price)}</span>
      <span className="text-xs text-muted-foreground">{plan.period}</span>
      {perMonth && <span className="mt-1 text-xs text-muted-foreground">about {formatEgp(perMonth)} a month</span>}
    </button>
  );
}

// Status line under the invite-code box, from quote_order's message_key
const HINTS = {
  code_ok: { tone: "ok", text: "Invite code applied ✓ · تم تطبيق كود الدعوة" },
  code_invalid: { tone: "warn", text: "That code isn't valid · الكود ده مش صحيح" },
  code_own: { tone: "warn", text: "You can't use your own code · مينفعش تستخدم كودك الشخصي" },
};

function Row({ label, value, tone, strong }) {
  return (
    <div className={cx("flex min-w-0 items-baseline justify-between gap-3", strong ? "text-base font-semibold" : "text-sm")}>
      <span className={cx("min-w-0", !strong && "text-muted-foreground")}>{label}</span>
      <span dir="ltr" className={cx("shrink-0 tabular-nums", tone)}>
        {value}
      </span>
    </div>
  );
}

function CopyNumber({ label, number, copied, onCopy }) {
  return (
    <div className="min-w-0 rounded-2xl border border-border/60 bg-card p-4">
      <p className="text-sm font-medium">{label}</p>
      <div className="mt-3 flex min-w-0 flex-wrap items-center gap-3">
        <span
          dir="ltr"
          className="select-all rounded-xl border border-border bg-background px-4 py-2.5 font-mono text-lg font-semibold tracking-wider"
        >
          {number}
        </span>
        <button
          type="button"
          onClick={onCopy}
          className={cx(
            "inline-flex h-11 min-w-32 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition",
            copied
              ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "border-border bg-background hover:border-primary hover:text-primary"
          )}
        >
          {copied ? <Check className="size-4" strokeWidth={3} /> : <Copy className="size-4" />}
          <span aria-live="polite">{copied ? "Copied!" : "Copy Number"}</span>
        </button>
      </div>
    </div>
  );
}

// "Upgrade to Pasty Pro" pop-up:
//   1. pick a plan   2. optional invite code with a live price   3. create the order   4. pay + send the receipt
// A student with a pending order goes straight to step 4 and can cancel it.
export default function UpgradeModal({ open, onClose, reason }) {
  const { profile, plan: current } = useAuth();
  const { plans, loaded } = useSubscriptionPlans(open);
  const wallet = useWallet(open);
  const { openInvite } = useParentInvite();
  const pilot = usePilot();

  const [planId, setPlanId] = useState(null);
  const [code, setCode] = useState("");
  const [created, setCreated] = useState(null); // order made in this pop-up (the wallet may not know it yet)
  const [cancelled, setCancelled] = useState(null); // id of an order cancelled here, so a stale wallet is not shown again
  const [busy, setBusy] = useState(""); // "" | "create" | "cancel"
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(""); // "" | "vodafone" | "instapay"
  const timer = useRef(null);

  // Every time the pop-up opens: best-value plan, the code the student signed up with, nothing half-done
  useEffect(() => {
    if (!open) return;
    setPlanId(null);
    setCode(profile?.referred_by ?? "");
    setCreated(null);
    setCancelled(null);
    setBusy("");
    setMessage("");
    setCopied("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const walletOrder = normalizeOrder(wallet?.pending_order);
  const pending = created ?? (walletOrder && walletOrder.id !== cancelled ? walletOrder : null);
  const choosing = !pending;

  const activePlanId = plans.some((p) => p.id === planId) ? planId : defaultPlanId(plans);
  const chosen = plans.find((p) => p.id === activePlanId) ?? plans[0];
  const { quote, loading: quoting, error: quoteError } = useOrderQuote(activePlanId, code, open && choosing && loaded);
  const lines = quoteLines(quote);
  const hint = HINTS[quote?.message_key];
  const renewing = current?.state === "expired";

  async function copy(key, number) {
    if (!(await copyText(number))) return;
    setCopied(key);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(""), 2000);
  }

  async function create() {
    if (busy || !quote || quoting) return;
    setBusy("create");
    setMessage("");
    const { order, error } = await createOrder(activePlanId, code);
    setBusy("");
    if (order) {
      setCreated(order);
      return;
    }
    setMessage(
      /pending/i.test(error?.message ?? "")
        ? "You already have an order waiting for payment. · عندك طلب مستني الدفع بالفعل"
        : "We couldn't create the order. Check your connection and try again. · معرفناش نعمل الطلب، حاول تاني"
    );
  }

  async function cancel() {
    if (busy || !pending) return;
    if (!window.confirm("Cancel this order? · تلغي الطلب ده؟")) return;
    setBusy("cancel");
    setMessage("");
    const { error } = await cancelOrder(pending.id);
    setBusy("");
    if (error) {
      setMessage("We couldn't cancel the order. Try again. · معرفناش نلغي الطلب، حاول تاني");
      return;
    }
    setCancelled(pending.id);
    setCreated(null);
  }

  const url = pending ? orderWhatsAppUrl(profile, pending) : null;

  // The pilot: no price and no subscribe call to action anywhere. An order the student already
  // placed keeps its payment step, because that price is a commitment they have already agreed to.
  if (pilot && !pending) {
    return (
      <Modal open={open} onClose={onClose} title={renewing ? "Renew Pasty Pro" : "Pasty Pro"} maxWidth="max-w-xl">
        <PilotCard
          note={
            reason
              ? `${reason} Message us on WhatsApp and we will set it up for you.`
              : undefined
          }
        />
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title={renewing ? "Renew Pasty Pro" : "Upgrade to Pasty Pro"} maxWidth="max-w-3xl">
      <div className="min-w-0 space-y-6">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm shadow-primary/30">
            <Crown className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold leading-snug">
              {pending
                ? "Your order is ready. Pay to activate Pro"
                : renewing
                  ? "Welcome back! Renew to unlock everything again"
                  : "Unlock all of Pasty for your exam board"}
            </p>
            {renewing && current.expires && (
              <p className="mt-0.5 text-sm text-muted-foreground">Your Pro plan ended on {formatDate(current.expires)}.</p>
            )}
            {reason && !pending && <p className="mt-0.5 text-sm text-muted-foreground">{reason}</p>}
          </div>
        </div>

        {choosing ? (
          <>
            {/* 1. plan */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">1. Choose your plan</h3>
              <div
                role="radiogroup"
                aria-label="Subscription plan"
                className={cx("grid gap-3 sm:items-stretch", plans.length >= 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}
              >
                {plans.map((p) => (
                  <PlanCard key={p.id} plan={p} selected={p.id === activePlanId} onSelect={setPlanId} />
                ))}
              </div>
              <ul className="grid gap-x-6 gap-y-1.5 rounded-xl border border-border/60 bg-muted/40 p-3.5 text-sm sm:grid-cols-2">
                {PLAN_FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" strokeWidth={3} />
                    {f}
                  </li>
                ))}
              </ul>
            </section>

            {/* 2. invite code + live price */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">
                2. Invite code <span className="font-normal text-muted-foreground">(optional · اختياري)</span>
              </h3>
              <input
                value={code}
                onChange={(e) => setCode(normalizeRef(e.target.value))}
                dir="ltr"
                inputMode="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="e.g. khaled1626"
                aria-label="Invite code"
                className="h-11 w-full min-w-0 rounded-xl border border-border bg-background px-4 font-mono text-sm tracking-wider outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
              {code && hint && (
                <p
                  role="status"
                  dir="auto"
                  className={cx("text-xs font-medium", hint.tone === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}
                >
                  {hint.text}
                </p>
              )}

              <div className="space-y-2.5 rounded-2xl border border-border/60 bg-card p-4" aria-live="polite">
                {lines ? (
                  <>
                    <Row label={chosen?.name ?? "Plan"} value={formatEgp(lines.list)} />
                    {lines.friend > 0 && (
                      <Row label="Friend discount · خصم الصديق" value={`− ${formatEgp(lines.friend)}`} tone="text-emerald-600 dark:text-emerald-400" />
                    )}
                    {lines.credit > 0 && (
                      <Row label="Referral credit · رصيدك" value={`− ${formatEgp(lines.credit)}`} tone="text-emerald-600 dark:text-emerald-400" />
                    )}
                    <div className="border-t border-border/60 pt-2.5">
                      <Row strong label="You pay · هتدفع" value={formatEgp(lines.final)} />
                    </div>
                    {lines.atFloor && (
                      <p className="text-xs text-muted-foreground">
                        Minimum order is {formatEgp(lines.min)}. · أقل سعر للطلب {lines.min} جنيه
                      </p>
                    )}
                  </>
                ) : quoteError ? (
                  <p className="text-sm text-destructive">We couldn't work out the price. Pick the plan again or refresh. · مقدرناش نحسب السعر</p>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <LoaderCircle className="size-4 animate-spin" /> Calculating your price…
                  </p>
                )}
                {lines && quoting && <p className="text-xs text-muted-foreground">Updating…</p>}
              </div>
            </section>

            {/* 3. create */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">3. Create your order</h3>
              <button
                type="button"
                onClick={create}
                disabled={!quote || quoting || !loaded || Boolean(busy)}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === "create" && <LoaderCircle className="size-4 animate-spin" />}
                Create Order / اشترك الآن
              </button>
              {message && (
                <p role="alert" className="text-center text-xs text-destructive">
                  {message}
                </p>
              )}
              <p className="text-center text-xs text-muted-foreground">
                Next you'll get your order number and the payment details. · بعد كده هتلاقي رقم الطلب وطرق الدفع
              </p>
              {/* Closes this pop-up first, then opens the parent one (never two pop-ups stacked) */}
              <p className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openInvite();
                  }}
                  className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  اطلب من ولي أمرك يدفع · Ask your parent to pay
                </button>
              </p>
            </section>
          </>
        ) : (
          <>
            {/* 4. pay */}
            <section className="space-y-3">
              <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4">
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Order reference · رقم الطلب</p>
                    <p dir="ltr" className="select-all font-mono text-2xl font-bold tracking-[0.2em]">
                      {pending.ref}
                    </p>
                  </div>
                  <div className="min-w-0 text-right">
                    <p className="text-xs text-muted-foreground">{pending.plan_name}</p>
                    <p dir="ltr" className="text-2xl font-bold tracking-tight">
                      {formatEgp(pending.final_price)}
                    </p>
                  </div>
                </div>
              </div>

              <h3 className="text-sm font-semibold">Pay with Vodafone Cash or InstaPay</h3>
              <p className="text-sm text-muted-foreground">
                Send exactly <strong className="text-foreground">{formatEgp(pending.final_price)}</strong> to one of
                these numbers:
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <CopyNumber
                  label="Vodafone Cash"
                  number={VODAFONE_CASH_NUMBER}
                  copied={copied === "vodafone"}
                  onCopy={() => copy("vodafone", VODAFONE_CASH_NUMBER)}
                />
                <CopyNumber
                  label="InstaPay"
                  number={INSTAPAY_NUMBER}
                  copied={copied === "instapay"}
                  onCopy={() => copy("instapay", INSTAPAY_NUMBER)}
                />
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Send us the receipt</h3>
              {url ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  <MessageCircle className="size-5" /> Send Payment Receipt via WhatsApp
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-muted text-sm font-medium text-muted-foreground"
                >
                  <MessageCircle className="size-5" /> Payment contact not set up yet
                </button>
              )}
              <p className="text-center text-xs text-muted-foreground">
                The message already has your username, plan, exact price and order reference. Attach the receipt
                screenshot and send it, and we switch your account to Pro.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
                <button
                  type="button"
                  onClick={cancel}
                  disabled={Boolean(busy)}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-border/60 px-4 text-sm font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-50"
                >
                  {busy === "cancel" && <LoaderCircle className="size-4 animate-spin" />}
                  Cancel Order
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  Close · اقفل
                </button>
              </div>
              {message && (
                <p role="alert" className="text-center text-xs text-destructive">
                  {message}
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </Modal>
  );
}
