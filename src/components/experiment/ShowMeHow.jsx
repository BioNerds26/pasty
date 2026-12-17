// src/components/experiment/ShowMeHow.jsx
//
// "Show me how": the shared kit's walkthrough. An experiment hands it a script of steps, each one
// applying a correct choice and carrying one sentence saying why that choice is right. The engine
// applies them one at a time on a timer, so the screen walks itself through the plan, and the
// student can stop it at any point and keep going with his own choices: stopping changes nothing
// about what has already been filled in.
//
// Nothing here knows about enzymes. A later experiment passes its own steps and gets the same
// behaviour, the same bar and the same stop button.
import { useCallback, useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";

import { cx } from "../../lib/utils";

const STEP_MS = 2200;

export function useShowMeHow(steps = []) {
  const [index, setIndex] = useState(-1);
  const [running, setRunning] = useState(false);
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const timer = useRef(null);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    setRunning(false);
    setIndex(-1);
  }, []);

  const start = useCallback(() => {
    clearTimeout(timer.current);
    setIndex(0);
    setRunning(true);
  }, []);

  useEffect(() => {
    if (!running) return undefined;
    const list = stepsRef.current;
    if (index < 0) return undefined;
    if (index >= list.length) {
      setRunning(false);
      setIndex(-1);
      return undefined;
    }
    list[index]?.run?.();
    timer.current = setTimeout(() => setIndex((i) => i + 1), STEP_MS);
    return () => clearTimeout(timer.current);
  }, [running, index]);

  const current =
    running && index >= 0 && index < stepsRef.current.length ? stepsRef.current[index] : null;

  return { running, index, total: steps.length, current, start, stop };
}

export function ShowMeHowButton({ onClick, label = "Show me how", disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-10 items-center gap-2 rounded-xl border border-primary/40 bg-primary/5 px-3 text-[13px] font-semibold text-primary transition hover:bg-primary/10 disabled:opacity-50"
    >
      <Play className="size-3.5" aria-hidden="true" />
      {label}
    </button>
  );
}

// The bar that says what is happening while the walkthrough runs. It is fixed to the bottom of the
// phone screen so it never covers the choice it is explaining.
export function ShowMeBar({ running, index, total, why, onStop }) {
  if (!running || !why) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-3">
      <div
        role="status"
        aria-live="polite"
        className={cx(
          "pointer-events-auto w-full max-w-xl rounded-2xl border border-primary/30 bg-card p-3 shadow-lg",
          "ring-1 ring-primary/10"
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
            Showing you how · {Math.min(index + 1, total)} of {total}
          </p>
          <button
            type="button"
            onClick={onStop}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-[12px] font-medium text-foreground"
          >
            <Square className="size-3" aria-hidden="true" />
            Stop
          </button>
        </div>
        <p className="mt-1 text-[13px] leading-snug text-foreground">{why}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Stop any time and take over: what is already chosen stays.
        </p>
      </div>
    </div>
  );
}
