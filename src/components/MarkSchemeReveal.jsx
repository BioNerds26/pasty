// src/components/MarkSchemeReveal.jsx
//
// Reveal Mark Scheme, for every format that has a scheme to reveal.
//
// It stays a button until the student presses it, and the panel underneath lists the answers the
// marking accepts, read from the same options the marker reads (src/lib/revealScheme.js). Nothing
// here renders during an exam, and nothing here records anything: pressing it opens a panel and
// touches no answer, so the question counts as attempted exactly as it did before.
//
// It sits below the answer area on purpose. That is where it already stood once a table had been
// checked, so revealing before the check does not move the controls above it.
import { useMemo, useState } from "react";
import { Eye } from "lucide-react";

import { revealScheme } from "../lib/revealScheme";
import { cx } from "../lib/utils";

export default function MarkSchemeReveal({ question, answered = true, className }) {
  const [open, setOpen] = useState(false);
  const scheme = useMemo(() => revealScheme(question, { answered }), [question, answered]);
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
                <span className="break-words">{line.accepted.join(" / ")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
