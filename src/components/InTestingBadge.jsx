// src/components/InTestingBadge.jsx
//
// The status pill for a screen a student can reach but not use yet. Shared so the words are
// literally the same string in every place that shows it (src/lib/statusLabels.js).

import { IN_TESTING } from "../lib/statusLabels";
import { cx } from "../lib/utils";

export default function InTestingBadge({ className }) {
  return (
    <p
      className={cx(
        "inline-flex items-center rounded-full border border-border/60 bg-muted/60 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground",
        className,
      )}
    >
      {IN_TESTING}
    </p>
  );
}
