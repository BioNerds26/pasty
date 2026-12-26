// src/components/experiment/LabPrediction.jsx
//
// The opening beat: one prediction, three options, one tap, nothing marked.
//
// No countdown. The owner rejected the fifteen-second clock: the beat is a tap, about two seconds,
// and a clock in front of it turns a quick guess into a wait. So the screen asks, the student taps,
// the lab moves on. A student who does not want to guess has a way past it, and the lab carries on
// exactly as if he had skipped it, because a first step that can trap a student is worse than no
// first step.
//
// It is not a quiz: nothing here says right or wrong, and the words are the same whatever he taps.
// The answer comes back at the end, when the graph is in front of him and the question is worth
// something.
import { useRef } from "react";

export default function LabPrediction({ prediction, onChoose }) {
  const done = useRef(false);

  function finish(choiceIndex) {
    if (done.current) return;
    done.current = true;
    onChoose?.(choiceIndex);
  }

  if (!prediction) return null;

  return (
    <section className="rounded-2xl border border-border/60 bg-card p-4 sm:p-5">
      <p dir="rtl" lang="ar" className="text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        قبل ما تبدأ · مش متصحح
      </p>

      <p dir="rtl" lang="ar" className="mt-2 text-right text-base font-medium leading-snug">
        {prediction.question}
      </p>

      <div className="mt-3 space-y-2">
        {prediction.options.map((option, index) => (
          <button
            key={option}
            type="button"
            dir="rtl"
            lang="ar"
            onClick={() => finish(index)}
            className="tap flex h-12 w-full items-center justify-start rounded-xl border border-border/60 bg-background px-4 text-right text-sm font-medium transition hover:border-primary/60 hover:bg-muted active:scale-[0.99]"
          >
            {option}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => finish(null)}
        dir="rtl"
        lang="ar"
        className="mt-2 inline-flex h-9 items-center text-[12px] font-medium text-muted-foreground underline-offset-2 hover:underline"
      >
        عدّي السؤال
      </button>
    </section>
  );
}
