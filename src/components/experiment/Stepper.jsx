// src/components/experiment/Stepper.jsx
//
// The steps of the experiment, always on screen. Each step is one screen of the page, so the strip
// can never name a question the screen is not asking: what you change, what you measure, keeping
// it fair, and the trial. A step already reached can be tapped to go back to it; a step not reached
// yet cannot be jumped to, because the plan behind it does not exist yet.
import { cx } from "../../lib/utils";

export const LAB_STEPS = [
  { id: "change", label: "What you change" },
  { id: "measure", label: "What you measure" },
  { id: "fair", label: "Keep it fair" },
  { id: "run", label: "Run the trial" },
];

export default function Stepper({ current = 0, maxReachable, onGo }) {
  return (
    <ol className="mt-3 grid grid-cols-4 gap-1" aria-label="Steps">
      {LAB_STEPS.map((step, i) => {
        const done = i < current;
        const now = i === current;
        const reachable = i <= Math.max(current, maxReachable ?? current);
        return (
          <li key={step.id}>
            <button
              type="button"
              disabled={!reachable || !onGo}
              onClick={() => onGo?.(i)}
              aria-current={now ? "step" : undefined}
              className={cx(
                "w-full rounded-xl border px-1.5 py-1.5 text-left transition",
                now
                  ? "border-primary bg-accent text-accent-foreground"
                  : done
                    ? "border-border bg-card text-foreground hover:border-primary/60"
                    : "border-border/60 bg-muted/40 text-muted-foreground",
                reachable && onGo ? "cursor-pointer" : "cursor-default"
              )}
            >
              <span className="flex items-start gap-1">
                <span
                  className={cx(
                    "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full text-[9px] font-bold",
                    now
                      ? "bg-primary text-primary-foreground"
                      : done
                        ? "bg-emerald-500 text-white"
                        : "bg-muted-foreground/30 text-background"
                  )}
                >
                  {done ? "✓" : i + 1}
                </span>
                <span className="text-[10.5px] font-semibold leading-tight">{step.label}</span>
              </span>
              <span
                className={cx(
                  "mt-1 block h-0.5 rounded-full",
                  now ? "bg-primary" : done ? "bg-emerald-500" : "bg-transparent"
                )}
              />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
