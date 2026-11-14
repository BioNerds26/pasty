import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import { cx } from "../lib/utils";

// A friendly "nothing here yet" panel with an optional call-to-action button
export default function EmptyState({ icon: Icon, title, children, action, className }) {
  return (
    <div
      className={cx(
        "flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center",
        className
      )}
    >
      {Icon && (
        <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
          <Icon className="size-6" />
        </span>
      )}
      <h2 className="mt-4 text-lg font-semibold tracking-tight">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{children}</p>
      {action && (
        <Link
          to={action.to}
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
        >
          {action.label} <ArrowRight className="size-4" />
        </Link>
      )}
    </div>
  );
}
