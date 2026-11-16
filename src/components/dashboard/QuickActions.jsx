import { Link } from "react-router-dom";
import {
  BookOpenCheck,
  BookmarkCheck,
  CalendarCheck,
  ChevronRight,
  History as HistoryIcon,
  RotateCcw,
} from "lucide-react";

import { cx } from "../../lib/utils";
import Card from "../Card";

function Action({ to, icon: Icon, title, sub, disabled, primary }) {
  const classes = cx(
    "flex min-w-0 items-center gap-3 rounded-xl border p-3 text-left transition",
    primary
      ? "border-primary/40 bg-primary/5 hover:border-primary"
      : "border-border/60 bg-background hover:border-foreground/25 hover:bg-muted/50",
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

export default function QuickActions({ missedCount, bookmarkCount }) {
  return (
    <Card className="min-w-0 p-4 sm:p-6">
      <h2 className="font-semibold tracking-tight">Quick actions</h2>
      <div className="mt-5 grid min-w-0 grid-cols-1 gap-3">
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
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <Action to="/practice" icon={BookOpenCheck} title="New practice" sub="By chapter or past paper" />
          <Action to="/history" icon={HistoryIcon} title="History" sub="Your recent attempts" />
        </div>
        <Action to="/revision" icon={CalendarCheck} title="Revision plan" sub="Your weekly plan for an A*" />
      </div>
    </Card>
  );
}
