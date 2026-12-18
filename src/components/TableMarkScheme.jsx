// src/components/TableMarkScheme.jsx
//
// The Reveal Mark Scheme the table formats never had. It stays a button until a student presses it,
// and the panel underneath lists the answers the marking accepts, read from the same options the
// marker reads (src/lib/tableMarkScheme.js). Nothing here renders during an exam: QuestionCard only
// draws it once the table has been marked, and never in exam mode.
import { useMemo, useState } from "react";
import { Eye } from "lucide-react";

import { tableMarkScheme } from "../lib/tableMarkScheme";
import { cx } from "../lib/utils";

export default function TableMarkScheme({ question, className }) {
  const [open, setOpen] = useState(false);
  const scheme = useMemo(() => tableMarkScheme(question), [question]);
  if (!scheme) return null;

  return (
    <div className={cx("mt-4", className)}>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-border/60 bg-transparent px-5 text-sm font-medium transition hover:bg-muted"
        >
          <Eye className="size-4 text-primary" />
          Reveal Mark Scheme
        </button>
      )}

      {open && (
        <div className="pop-in rounded-xl border border-border/60 bg-muted/40 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold">
              Mark scheme{scheme.label ? ` · ${scheme.label}` : ""}
            </h3>
            <p className="text-xs text-muted-foreground">The answers the marking accepts</p>
          </div>
          <ul className="mt-3 space-y-2">
            {scheme.lines.map((line, i) => (
              <li
                key={`${line.label}-${i}`}
                className="rounded-xl border border-border/60 bg-background p-3 text-sm leading-relaxed"
              >
                <span className="font-medium">{line.label}</span>
                <span className="mx-1.5 text-muted-foreground">→</span>
                <span>{line.accepted.join(" / ")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
