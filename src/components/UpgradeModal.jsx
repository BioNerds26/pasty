import { useEffect, useRef, useState } from "react";
import { Check, Copy, Crown, MessageCircle } from "lucide-react";

import { useAuth } from "../lib/auth";
import { copyText } from "../lib/clipboard";
import { useParentInvite } from "../lib/parentInvite";
import {
  PLAN_FEATURES,
  PLANS,
  INSTAPAY_NUMBER,
  VODAFONE_CASH_NUMBER,
  formatDate,
  formatEgp,
  upgradeWhatsAppUrl,
} from "../lib/plan";
import { configFor } from "../lib/practice";
import { cx } from "../lib/utils";
import Modal from "./Modal";

const DEFAULT_PLAN = PLANS.find((p) => p.best)?.id ?? PLANS[0].id;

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

// "Upgrade to Pasty Pro" pop-up: pick a plan, pay by Vodafone Cash or InstaPay, send the receipt on WhatsApp.
// `reason` is a short line about what the student tried to open.
export default function UpgradeModal({ open, onClose, reason }) {
  const { profile, board, plan: current } = useAuth();
  const [planId, setPlanId] = useState(DEFAULT_PLAN);
  const [copied, setCopied] = useState(""); // which number was just copied: "" | "vodafone" | "instapay"
  const timer = useRef(null);
  const { openInvite } = useParentInvite();

  // Start from the best-value plan each time the pop-up opens
  useEffect(() => {
    if (open) {
      setPlanId(DEFAULT_PLAN);
      setCopied("");
    }
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const chosen = PLANS.find((p) => p.id === planId) ?? PLANS[0];
  const url = upgradeWhatsAppUrl(profile, board ? configFor(board).short : "", chosen);
  const renewing = current?.state === "expired";

  async function copy(key, number) {
    const ok = await copyText(number);
    if (!ok) return;
    setCopied(key);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(""), 2000);
  }

  return (
    <Modal open={open} onClose={onClose} title={renewing ? "Renew Pasty Pro" : "Upgrade to Pasty Pro"} maxWidth="max-w-3xl">
      <div className="space-y-6">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm shadow-primary/30">
            <Crown className="size-5" />
          </span>
          <div>
            <p className="font-semibold leading-snug">
              {renewing ? "Welcome back! Renew to unlock everything again" : "Unlock all of Pasty for your exam board"}
            </p>
            {renewing && current.expires && (
              <p className="mt-0.5 text-sm text-muted-foreground">Your Pro plan ended on {formatDate(current.expires)}.</p>
            )}
            {reason && <p className="mt-0.5 text-sm text-muted-foreground">{reason}</p>}
          </div>
        </div>

        {/* 1. plan */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">1. Choose your plan</h3>
          <div role="radiogroup" aria-label="Subscription plan" className="grid gap-3 sm:grid-cols-3 sm:items-stretch">
            {PLANS.map((p) => (
              <PlanCard key={p.id} plan={p} selected={p.id === planId} onSelect={setPlanId} />
            ))}
          </div>
          <ul className="grid gap-x-6 gap-y-1.5 rounded-xl border border-border bg-muted/40 p-3.5 text-sm sm:grid-cols-2">
            {PLAN_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" strokeWidth={3} />
                {f}
              </li>
            ))}
          </ul>
        </section>

        {/* 2. pay */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">2. Pay with Vodafone Cash or InstaPay</h3>
          <p className="text-sm text-muted-foreground">
            Send <strong className="text-foreground">{formatEgp(chosen.price)}</strong> ({chosen.name}) to one of
            these numbers:
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { key: "vodafone", label: "Vodafone Cash", number: VODAFONE_CASH_NUMBER },
              { key: "instapay", label: "InstaPay", number: INSTAPAY_NUMBER },
            ].map(({ key, label, number }) => (
              <div key={key} className="rounded-2xl border border-border bg-card p-4">
                <p className="text-sm font-medium">{label}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <span
                    dir="ltr"
                    className="select-all rounded-xl border border-border bg-background px-4 py-2.5 font-mono text-lg font-semibold tracking-wider"
                  >
                    {number}
                  </span>
                  <button
                    type="button"
                    onClick={() => copy(key, number)}
                    className={cx(
                      "inline-flex h-11 min-w-32 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition",
                      copied === key
                        ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-border bg-background hover:border-primary hover:text-primary"
                    )}
                  >
                    {copied === key ? <Check className="size-4" strokeWidth={3} /> : <Copy className="size-4" />}
                    <span aria-live="polite">{copied === key ? "Copied!" : "Copy Number"}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. receipt */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">3. Send us the receipt</h3>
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
            The message already has your name, username, exam board, chosen plan and price. Attach the receipt
            screenshot, send it, and we switch your account to Pro.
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
      </div>
    </Modal>
  );
}
