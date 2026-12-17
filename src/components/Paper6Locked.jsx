// src/components/Paper6Locked.jsx
//
// What a free student sees where the Paper 6 skills would be.
//
// A free student cannot read these rows at all: the database hides every published Paper 6
// question that is not in a free topic, which today is all but 27 of them, scattered across seven
// papers. Drawing twelve skill cards from that would put counts on screen that describe the slice
// rather than the paper ("1 question" for conclusions, and four skills reading "No questions yet"),
// and a student would take that for a half-built feature. So a free student gets one panel instead:
// the label, what the student will practise, and the twelve skills by name.
//
// Three rules kept here on purpose:
//   - no numbers, because any number a free student can read is a number about the slice, and a
//     hard-coded total would go stale the moment a paper is added;
//   - no lab card inside it, because a panel that is not open yet with a bench he cannot enter is
//     two closed doors in a row;
//   - no way in, because there is nothing to get in to yet. The page's own Free plan bar carries
//     the upgrade path, and it does not promise Paper 6.

import { FlaskConical } from "lucide-react";

import InTestingBadge from "./InTestingBadge";
import { PAPER_6_LOCKED_COPY } from "../lib/paper6LockedCopy";
import { PAPER_6_TYPES } from "../lib/questionTypes";
import { cx } from "../lib/utils";

export default function Paper6Locked({ className }) {
  return (
    <section
      aria-label="Paper 6 practice"
      className={cx("rounded-2xl border border-border/60 bg-card p-5 text-center sm:p-6", className)}
    >
      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <FlaskConical className="size-6" aria-hidden="true" />
      </span>

      <InTestingBadge className="mt-3" />

      <h2 className="mt-2 text-lg font-semibold tracking-tight">{PAPER_6_LOCKED_COPY.title}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
        {PAPER_6_LOCKED_COPY.body}
      </p>

      <ul
        className="mx-auto mt-3 flex max-w-md flex-wrap justify-center gap-1"
        aria-label="The skills Paper 6 practice covers"
      >
        {PAPER_6_TYPES.map((type) => (
          <li
            key={type.key}
            className="rounded-full border border-border/60 bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
          >
            {type.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
