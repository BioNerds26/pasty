import { Link } from "react-router-dom";
import { BookmarkCheck, ChevronRight, RotateCcw } from "lucide-react";

import { cx } from "../lib/utils";

// The two revision shortcuts that used to be "Quick actions" on the Dashboard.
// missedCount comes from stats.missedCount (latest attempt wrong, or marks below the maximum), unchanged.
function Action({ to, icon: Icon, title, sub, disabled, primary }) {
  const classes = cx(
    "flex w-full min-w-0 items-center gap-3 rounded-2xl border p-4 text-left transition",
    primary
      ? "border-primary/40 bg-primary/5 hover:border-primary"
      : "border-border/60 bg-card hover:border-foreground/25 hover:bg-muted/50",
    disabled && "pointer-events-none opacity-50"
  );
  const body = (
    <>
      <span
        className={cx(
          "flex size-10 shrink-0 items-center justify-center rounded-lg",
          primary ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
        )}
      >
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{sub}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 opacity-60" />
    </>
  );
  if (disabled) {
    return (
      <div className={classes} aria-disabled="true">
        {body}
      </div>
    );
  }
  return (
    <Link to={to} className={classes}>
      {body}
    </Link>
  );
}

export default function RevisionActions({ missedCount, bookmarkCount }) {
  return (
    <div className="grid w-full min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
      <Action
        primary={missedCount > 0}
        to="/practice/session?mode=wrong"
        icon={RotateCcw}
        title="Practice my wrong answers"
        sub={
          missedCount > 0
            ? `${missedCount} ${missedCount === 1 ? "question" : "questions"} to redo`
            : "Nothing to redo right now"
        }
        disabled={missedCount === 0}
      />
      <Action
        to="/bookmarks"
        icon={BookmarkCheck}
        title="Review bookmarks"
        sub={`${bookmarkCount} saved ${bookmarkCount === 1 ? "question" : "questions"}`}
      />
    </div>
  );
}
