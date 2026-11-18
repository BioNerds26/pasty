import { useState } from "react";
import { Crown, Sparkles } from "lucide-react";

import Card from "../components/Card";
import UpgradeModal from "../components/UpgradeModal";
import { useAuth } from "../lib/auth";
import { freeNote, useFreeTopics } from "../lib/freeTopics";
import { formatDate, planOf } from "../lib/plan";

export default function Billing() {
  const { profile, isAdmin, board } = useAuth();
  const freeTopics = useFreeTopics(board); // which chapters are free (for the wording only)
  const [open, setOpen] = useState(false);
  const plan = planOf(profile);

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
        {!isAdmin && plan.state !== "pro" && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
          >
            <Sparkles className="size-4" /> {plan.state === "expired" ? "Renew" : "Upgrade"}
          </button>
        )}
      </Card>

      <UpgradeModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
