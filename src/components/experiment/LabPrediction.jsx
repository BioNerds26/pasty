// src/components/experiment/LabPrediction.jsx
//
// The opening beat: one prediction, one tap, fifteen seconds, nothing marked.
//
// It is not a gate. If the student does not tap, the clock runs out and the lab carries on as if he
// had skipped it, because a first step that can trap a student is worse than no first step. It is
// also not a quiz: nothing on this screen says right or wrong, and the words are the same whatever
// he taps. The answer comes back at the end, when the graph is in front of him and the question is
// worth something.
import { useEffect, useRef, useState } from "react";

import { PREDICTION_SECONDS } from "../../lib/labPrediction";

export default function LabPrediction({ prediction, onChoose, seconds = PREDICTION_SECONDS }) {
  const [chosen, setChosen] = useState(null);
  const [left, setLeft] = useState(seconds);
  const done = useRef(false);

  function finish(choiceIndex) {
    if (done.current) return;
    done.current = true;
    onChoose?.(choiceIndex);
  }

  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(() => {
      const remaining = seconds - Math.floor((Date.now() - started) / 1000);
      setLeft(remaining > 0 ? remaining : 0);
      if (remaining <= 0) {
        clearInterval(tick);
        finish(null);
      }
    }, 250);
    return () => clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);

  if (!prediction) return null;

  return (
    <section className="rounded-2xl border border-border/60 bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Before you start · not marked
        </p>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground" aria-hidden="true">
          {left}s
        </span>
      </div>

      <p className="mt-2 text-base font-medium leading-snug">{prediction.question}</p>

      <div className="mt-3 space-y-2">
        {prediction.options.map((option, index) => {
          const picked = chosen === index;
          return (
            <button
              key={option}
              type="button"
              onClick={() => {
                if (done.current) return;
                setChosen(index);
                // No verdict, no colour change beyond the tap itself: the lab moves on.
                finish(index);
              }}
              className={
                picked
                  ? "tap flex w-full items-center gap-3 rounded-xl border border-primary bg-primary/5 p-3 text-left text-sm"
                  : "tap flex w-full items-center gap-3 rounded-xl border border-border/60 bg-background p-3 text-left text-sm hover:border-foreground/25"
              }
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-semibold text-foreground">
                {String.fromCharCode(65 + index)}
              </span>
              <span className="min-w-0 flex-1">{option}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-[11px] leading-snug text-muted-foreground">
        A guess is the point. You will find out at the end whether it held.
      </p>
    </section>
  );
}
