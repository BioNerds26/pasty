// src/components/Paper6Types.jsx
//
// Paper 6 in Classified practice, grouped by practical skill instead of by chapter.
//
// Why: Paper 6 (Alternative to Practical) is not built chapter by chapter. Every question on it
// tests one practical skill - planning an investigation, drawing a specimen, plotting a graph - and
// a student revising for it wants "every drawing question", not "Chapter 7". Every live Paper 6 row
// carries its skill in options->>'question_type', so this is a filter, not a copy: one row, one card,
// one question when the session starts.
//
// What it decides for itself:
//   - the twelve skills are drawn in four short families (src/lib/questionTypes.js owns the labels
//     and the order), because twelve cards in one grid is a wall on a 390 phone;
//   - each card carries its live count, so a student sees the size of the set before tapping it;
//   - one tap starts that skill's session. Nothing else to confirm: the count on the card is the
//     thing they are agreeing to, and the session saves its place like any other;
//   - a skill with nothing published yet still gets a card, greyed and unreadable to a tap, so the
//     set of skills is the same for every student on every day and no card appears and vanishes as
//     the paper is built.

import { useEffect, useState } from "react";

import { applyYearRangeFilter } from "../lib/practice";
import { countByType, PAPER_6, paper6Families } from "../lib/questionTypes";
import { supabase } from "../lib/supabase";
import { studentQuestionFilter } from "../lib/questionGuard";
import { cx } from "../lib/utils";

function countLine(state, count) {
  if (state === "loading") return "Counting…";
  if (count === 0) return "No questions yet";
  return `${count} question${count === 1 ? "" : "s"}`;
}

export default function Paper6Types({ board, yearRange = "recent", onStart }) {
  const [data, setData] = useState({ state: "loading", counts: {}, unknown: 0 });

  useEffect(() => {
    let cancelled = false;
    setData((d) => ({ ...d, state: "loading" }));
    // Only the id and the skill are needed to count: the whole row, with its stem and figures, is
    // fetched once, by the session, for the skill the student actually taps.
    let q = supabase
      .from("questions")
      .select("id,options->>question_type")
      .eq("is_published", true)
      .eq("board", board)
      .eq("paper", PAPER_6);
    q = studentQuestionFilter(q);
    q = applyYearRangeFilter(q, yearRange);
    q.then(({ data: rows, error }) => {
      if (cancelled) return;
      if (error) return setData({ state: "error", counts: {}, unknown: 0 });
      setData({ state: "ready", ...countByType(rows ?? []) });
    });
    return () => {
      cancelled = true;
    };
  }, [board, yearRange]);

  if (data.state === "error") {
    return <p className="text-sm text-destructive">Couldn't load the Paper 6 skills. Please refresh.</p>;
  }

  const families = paper6Families(data.counts);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold">Practice by practical skill</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Paper 6 doesn't go chapter by chapter. It tests the skills you use at the bench, so pick the one you want
          and the questions follow.
        </p>
      </div>

      {families.map((family) => (
        <section key={family.key} aria-labelledby={`p6-family-${family.key}`} className="space-y-2.5">
          <h3 id={`p6-family-${family.key}`} className="text-sm font-semibold text-muted-foreground">
            {family.title}
          </h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {family.types.map((type) => {
              const empty = type.count === 0;
              return (
                <button
                  key={type.key}
                  type="button"
                  disabled={empty || data.state === "loading"}
                  onClick={() => onStart(type.key)}
                  className={cx(
                    "flex min-h-20 flex-col items-start justify-between gap-1.5 rounded-2xl border p-3.5 text-left shadow-sm transition",
                    empty
                      ? "cursor-default border-border/40 bg-card/60"
                      : "border-border/60 bg-card hover:border-primary/60 hover:bg-muted active:scale-[0.99]"
                  )}
                >
                  <span
                    className={cx(
                      "text-sm font-semibold leading-snug",
                      empty ? "text-muted-foreground" : "text-foreground"
                    )}
                  >
                    {type.label}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">
                    {countLine(data.state, type.count)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
