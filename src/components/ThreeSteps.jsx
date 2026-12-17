// The three steps, joined by a dashed line, and one number as proof.
//
// The steps are the student's own three moves, not a signup funnel: answer five, get marked the way the
// exam marks you, see where the marks went. The number is the count of questions in the bank, read from
// the questions table when the page loads. It is not written into the file, because it moves as rows are
// published: if the count cannot be read, the number block does not render at all rather than showing a
// stale one.
import { useEffect, useState } from "react";

import { supabase } from "../lib/supabase";

const STEPS = [
  {
    n: 1,
    title: "Answer five questions",
    body: "Five past-paper questions for your board. No account, no card.",
  },
  {
    n: 2,
    title: "Get marked the way the exam marks you",
    body: "Multiple choice, matching, tick tables and complete tables are marked on the spot.",
  },
  {
    n: 3,
    title: "See exactly where the marks went",
    body: "Every miss, the chapter it came from, and the mark scheme that would have earned it.",
  },
];

export default function ThreeSteps() {
  const [count, setCount] = useState(null);

  useEffect(() => {
    let alive = true;
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .then(({ count: n, error }) => {
        if (alive && !error && typeof n === "number" && n > 0) setCount(n);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section id="how-it-works" className="scroll-mt-24">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Three steps, and you know</h2>
      </div>

      <div className="relative mx-auto mt-10 max-w-md md:max-w-3xl">
        {/* the dashed line the numbers sit on: down the left on a phone, across on a wide screen */}
        <div
          aria-hidden="true"
          className="absolute left-[19px] top-6 bottom-6 border-l border-dashed border-border/90 md:left-[12%] md:right-[12%] md:top-[19px] md:bottom-auto md:border-l-0 md:border-t"
        />
        <ol className="relative space-y-8 md:flex md:space-y-0 md:gap-6">
          {STEPS.map((s) => (
            <li key={s.n} className="flex gap-4 md:flex-1 md:flex-col md:items-center md:gap-3 md:text-center">
              <span className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-card text-sm font-bold">
                {s.n}
              </span>
              <div className="md:mt-1">
                <p className="font-semibold leading-snug">{s.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {count !== null && (
        <div className="mx-auto mt-14 max-w-md text-center">
          <p className="text-5xl font-bold tracking-tight tabular-nums sm:text-6xl">
            {count.toLocaleString("en-GB")}
          </p>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
            past-paper questions inside, each with the mark scheme the examiner used.
          </p>
        </div>
      )}
    </section>
  );
}
