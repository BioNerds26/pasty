import { useState } from "react";
import { Crown, Sparkles } from "lucide-react";

import Card from "../components/Card";
import PilotCard from "../components/PilotCard";
import UpgradeModal from "../components/UpgradeModal";
import { useAuth } from "../lib/auth";
import { freeNote, useFreeTopics } from "../lib/freeTopics";
import { usePilot } from "../lib/maintenance";
import { normalizeOrder, useWallet } from "../lib/orders";
import { formatDate, formatEgp, planOf } from "../lib/plan";

export default function Billing() {
  const { profile, isAdmin, board } = useAuth();
  const freeTopics = useFreeTopics(board); // which chapters are free (for the wording only)
  const [open, setOpen] = useState(false);
  const plan = planOf(profile);
  const pilot = usePilot();
  const wallet = useWallet(!isAdmin); // a pending order shows here and can be opened again to pay or cancel
  const pending = normalizeOrder(wallet?.pending_order);

  const title = isAdmin
    ? "Admin account"
    : plan.state === "pro"
      ? "Pasty Pro"
      : plan.state === "expired"
        ? "Pro has expired"
        : "Free plan";

  const detail = isAdmin
    ? "Admin accounts can open everything."
    : plan.state === "pro"
      ? plan.expires
        ? `Active until ${formatDate(plan.expires)}.`
        : "Active."
      : plan.state === "expired"
        ? `Your Pro plan ended on ${formatDate(plan.expires)}. Renew to unlock everything again.`
        : pilot
          ? freeNote(freeTopics, "open as a free trial")
          : `${freeNote(freeTopics, "open as a free trial")} Upgrade to unlock every chapter and all past papers.`.trim();

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Billing</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your plan and how to upgrade.</p>
      </div>

      <Card className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
          <Crown className="size-6" />
        </span>
        <div className="flex-1">
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p>
        </div>
        {!isAdmin && plan.state !== "pro" && !pilot && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
          >
            <Sparkles className="size-4" /> {plan.state === "expired" ? "Renew" : "Upgrade"}
          </button>
        )}
      </Card>

      {!isAdmin && pilot && plan.state !== "pro" && (
        <PilotCard note="Message us on WhatsApp and we will set up your account." />
      )}

      {!isAdmin && pending && plan.state !== "pro" && (
        <Card className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-primary/40 bg-primary/5 p-4 sm:p-5">
          <div className="min-w-0 text-sm">
            <p className="font-semibold">You have an order waiting for payment</p>
            <p className="mt-0.5 break-words text-xs text-muted-foreground">
              <span dir="ltr" className="font-mono font-semibold tracking-wider text-foreground">{pending.ref}</span> ·{" "}
              {pending.plan_name} · <span dir="ltr">{formatEgp(pending.final_price)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-border/60 px-4 text-sm font-semibold transition hover:bg-muted"
          >
            Payment details / Cancel
          </button>
        </Card>
      )}

      <UpgradeModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
