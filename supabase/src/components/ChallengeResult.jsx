import { Link } from "react-router-dom";
import { ArrowRight, MessageCircle, Sparkles } from "lucide-react";

import { parentWhatsAppUrl } from "../lib/challenge";
import { cx } from "../lib/utils";

// Shown when the 5-Minute Challenge ends: the score, a "your plan is ready" message,
// and a button that opens WhatsApp so the student can ask a parent to subscribe.
export default function ChallengeResult({ profile, stats }) {
  const first = String(profile?.full_name || "").trim().split(/\s+/)[0] || "there";
  const url = parentWhatsAppUrl(profile, stats);
  const tone =
    stats.accuracy >= 80
      ? "text-emerald-600 dark:text-emerald-400"
      : stats.accuracy >= 50
        ? "text-primary"
        : "text-amber-600 dark:text-amber-400";

  return (
    <div className="mx-auto w-full min-w-0 max-w-xl space-y-5 py-2 sm:py-6">
      <div className="rounded-2xl border border-border/60 bg-card p-5 text-center sm:p-8">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
          <Sparkles className="size-6" />
        </span>
        <p className="mt-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">Diagnostic ready</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Well done, {first}!</h1>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/60 p-4">
            <div className="text-3xl font-bold tracking-tight">
              {stats.got}
              <span className="text-lg font-semibold text-muted-foreground"> / {stats.max}</span>
            </div>
            <div className="mt-1 text-xs text-muted-foreground">5-Minute Challenge score</div>
          </div>
          <div className="rounded-xl bg-muted/60 p-4">
            <div className={cx("text-3xl font-bold tracking-tight", tone)}>{stats.accuracy}%</div>
            <div className="mt-1 text-xs text-muted-foreground">Accuracy</div>
          </div>
        </div>

        <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
          Based on your answers, <strong className="text-foreground">Pasty has built a customised study plan just for you</strong>.
          It points you to the exact chapters worth your time, so you save study hours and stay on track to
          <strong className="text-foreground"> guarantee the A*</strong>.
        </p>
      </div>

      <div className="rounded-2xl border border-primary/40 bg-primary/5 p-5 text-center sm:p-6">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-xl bg-primary px-6 text-base font-semibold text-primary-foreground transition hover:opacity-90"
        >
          <MessageCircle className="size-5 shrink-0" />
          <span dir="rtl" lang="ar">اطلب من والدك يشترك لك الآن</span>
        </a>
        <p className="mt-3 text-xs text-muted-foreground">
          Ask Your Parent to Subscribe. WhatsApp opens with a ready message
          {profile?.parent_phone ? " to your parent" : ", so you can choose your parent's chat"}.
        </p>
      </div>

      <div className="text-center">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition hover:text-foreground"
        >
          Continue to Dashboard <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}
