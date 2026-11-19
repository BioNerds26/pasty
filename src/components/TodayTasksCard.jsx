import { Link } from "react-router-dom";
import { Clock, Play } from "lucide-react";

import { chapterLabel, toneFor } from "../lib/analytics";
import Card from "./Card";
import { cx } from "../lib/utils";

// "مهام النهاردة": today's revision tasks only (day 1 of the plan from lib/planner.js), not the whole week.
// Used on both the Dashboard and the Revision page; pass the day from buildTodayTasks() / plan[0].
// Renders nothing when there is no plan yet.
export default function TodayTasksCard({ day, className }) {
  if (!day) return null;
  const tone = day.chapter && day.chapter.accuracy != null ? toneFor(day.chapter.accuracy) : null;

  return (
    <Card className={cx("flex w-full min-w-0 flex-col p-4 sm:p-6", className)}>
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 dir="rtl" lang="ar" className="text-left text-lg font-semibold leading-snug tracking-tight">
            مهام النهاردة
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Today's tasks</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
          <Clock className="size-3.5" /> {day.minutes} min
        </span>
      </div>

      <h3 className="mt-4 break-words font-semibold leading-snug">
        {day.chapter ? chapterLabel(day.chapter.topic) : "Review day"}
      </h3>
      {day.chapter && (
        <p className={cx("mt-0.5 text-xs", tone ? tone.text : "text-muted-foreground")}>
          {day.chapter.accuracy == null ? "Not started yet" : `${day.chapter.accuracy}% so far · ${tone.label}`}
        </p>
      )}

      <ol className="mt-4 min-w-0 space-y-2.5">
        {day.steps.map((s, i) => (
          <li key={s} className="flex min-w-0 items-start gap-3 text-sm leading-relaxed text-muted-foreground">
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {i + 1}
            </span>
            <span className="min-w-0 break-words">{s}</span>
          </li>
        ))}
      </ol>

      <Link
        to={day.link}
        className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
      >
        <Play className="size-4" /> {day.linkLabel}
      </Link>
    </Card>
  );
}
