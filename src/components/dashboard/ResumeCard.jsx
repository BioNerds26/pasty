import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Play } from "lucide-react";

import { progressOf } from "../../lib/activeSession";
import { savedAgo, unsubmittedCount } from "../../lib/practiceSession";
import { loadSession } from "../../lib/practiceSessionStore";
import { useAuth } from "../../lib/auth";

const primary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90";
const outline =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border/60 bg-transparent px-5 text-sm font-semibold transition hover:bg-muted";

// Top of the dashboard: pick up an unfinished practice session, or start a new one.
// The session is read from the server, so one started on the phone is offered on the laptop too.
// `solved` is how many questions the student has answered so far (0 = brand new).
export default function ResumeCard({ solved }) {
  const { user, board, isPro } = useAuth();
  const [saved, setSaved] = useState(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setChecked(false);
    loadSession(user?.id, board).then((session) => {
      if (cancelled) return;
      setSaved(session);
      setChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, board]);

  if (!checked) return null; // a moment, while the server answers

  if (saved) {
    const { total, answered, position } = progressOf(saved);
    const typed = unsubmittedCount(saved);
    return (
      <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Continue where you left off
            </p>
            <h2 className="mt-1 truncate text-lg font-semibold tracking-tight">{saved.sessionTitle}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Question {position} of {total} · {answered} answered
              {saved.updatedAt ? ` · saved ${savedAgo(saved.updatedAt)}` : ""}
            </p>
            {typed > 0 && (
              <p className="mt-1 text-sm text-muted-foreground">
                {typed === 1 ? "One answer you typed is" : `${typed} answers you typed are`} still there,
                unsent.
              </p>
            )}
            <div
              className="mt-3 h-1.5 max-w-sm overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={answered}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-label="Session progress"
            >
              <div className="h-full rounded-full bg-primary" style={{ width: `${(answered / total) * 100}%` }} />
            </div>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Link
              to={`/practice/session?resume=1&mode=${encodeURIComponent(saved.mode)}&style=${saved.style}`}
              className={primary}
            >
              <Play className="size-4" /> Continue Practicing
            </Link>
            <Link to="/practice" className={outline}>
              Start New Practice
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const label =
    solved === 0 ? (isPro ? "Start Your First Practice" : "Start Your Free Chapter 1 Practice") : "Start New Practice";
  return (
    <div className="flex">
      <Link to="/practice" className={`${primary} w-full sm:w-auto`}>
        {label} <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}
