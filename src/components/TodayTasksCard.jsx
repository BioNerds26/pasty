import { Link } from "react-router-dom";
import { CheckCircle2, Clock, Flame, Play, Zap } from "lucide-react";

import { chapterLabel, toneFor } from "../lib/analytics";
import { cx } from "../lib/utils";
import Card from "./Card";

export default function TodayTasksCard({
  day,
  solvedToday = 0,
  targetQuestions = null,
  quickMode = false,
  onToggleQuickMode = null,
  streak = 0,
  streakFrozen = false,
  className,
}) {
  if (!day) return null;

  const tone = day.chapter && day.chapter.accuracy != null ? toneFor(day.chapter.accuracy) : null;
  const baseTarget = targetQuestions ?? day.targetQuestions ?? 15;
  const effectiveTarget = quickMode ? 5 : baseTarget;
  const effectiveMinutes = quickMode ? 10 : day.minutes;
  const pct = Math.min(100, Math.round((solvedToday / Math.max(effectiveTarget, 1)) * 100));
  const goalReached = solvedToday >= effectiveTarget;
  const streakSafe = solvedToday >= 5;

  const title = day.unit?.label ?? (day.chapter ? chapterLabel(day.chapter.topic) : "Daily Revision");
  const startLink = day.primaryLink ?? day.link ?? "/practice";

  return (
    <Card className={cx("flex w-full min-w-0 flex-col border-primary/40 p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 dir="rtl" lang="ar" className="text-lg font-semibold leading-snug tracking-tight">
              مهام النهاردة
            </h2>
            {streak > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Flame className="size-3.5" /> {streak}d streak{streakFrozen ? " · Freeze active" : ""}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {quickMode ? "Quick 10-min mode · 5 questions keeps your streak safe" : "Today's focused target"}
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          <Clock className="size-3.5" /> ~{effectiveMinutes} min · {effectiveTarget} Qs
        </span>
      </div>

      {/* Main target unit */}
      <div className="mt-4">
        <h3 className="break-words text-base font-semibold leading-snug sm:text-lg">{title}</h3>
        {day.chapter && (
          <p className={cx("mt-0.5 text-xs", tone ? tone.text : "text-muted-foreground")}>
            {day.chapter.accuracy == null ? "New chapter" : `${day.chapter.accuracy}% accuracy · ${tone.label}`}
          </p>
        )}
      </div>

      {/* Partial progress bar */}
      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium">
            {goalReached ? (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5" /> Today's goal complete ({solvedToday}/{effectiveTarget} Qs)
              </span>
            ) : (
              <span>
                Progress today: <strong>{solvedToday}</strong> / {effectiveTarget} questions
              </span>
            )}
          </span>
          {!goalReached && streakSafe && (
            <span className="text-emerald-600 dark:text-emerald-400">Streak saved ✓</span>
          )}
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-muted">
          <div
            className={cx("h-full rounded-full transition-all", goalReached ? "bg-emerald-500" : "bg-primary")}
            style={{ width: `${Math.max(pct, solvedToday > 0 ? 6 : 0)}%` }}
          />
        </div>
      </div>

      {/* Short action steps (if present) */}
      {Array.isArray(day.steps) && day.steps.length > 0 && (
        <ol className="mt-4 min-w-0 space-y-2">
          {day.steps.slice(0, 2).map((s, i) => (
            <li key={s} className="flex min-w-0 items-start gap-2.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {i + 1}
              </span>
              <span className="min-w-0 break-words">{s}</span>
            </li>
          ))}
        </ol>
      )}

      {/* Primary CTA + 10-minute minimum day toggle */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <Link
          to={startLink}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
        >
          <Play className="size-4" /> Start Now
        </Link>

        {onToggleQuickMode && (
          <button
            type="button"
            onClick={onToggleQuickMode}
            className={cx(
              "inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition",
              quickMode
                ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                : "border-border/60 bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Zap className="size-3.5" />
            {quickMode ? "Back to full target" : "Busy day? 10 min only"}
          </button>
        )}
      </div>
    </Card>
  );
}
