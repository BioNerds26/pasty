// src/components/DistinctAnswersQuestion.jsx
import { useMemo } from "react";
import { Check, CircleCheck, CircleX, X } from "lucide-react";
import {
  gradeDistinctAnswers,
  hasAnyDistinctEntry,
  normalizeDistinctAnswersOptions,
  slotCount,
} from "../lib/distinctAnswers";
import { cx } from "../lib/utils";

export default function DistinctAnswersQuestion({
  question,
  answers = {},
  onChangeAnswers,
  submitted = false,
  exam = false,
  onSubmit,
  saving = false,
}) {
  const { prompt } = useMemo(
    () => normalizeDistinctAnswersOptions(question?.options),
    [question?.options]
  );
  const slots = useMemo(() => slotCount(question), [question]);
  const result = useMemo(
    () => (submitted ? gradeDistinctAnswers(question, answers) : null),
    [submitted, question, answers]
  );

  const keys = Array.from({ length: slots }, (_, i) => String(i + 1));

  function setValue(key, value) {
    if (submitted) return;
    onChangeAnswers?.({ ...answers, [key]: value });
  }

  return (
    <div className="mt-6 space-y-4">
      <p className="text-xs text-muted-foreground">
        {prompt || "Write one answer in each box. Any order is fine."}
      </p>

      <div className="space-y-3">
        {keys.map((key) => {
          const credited = result?.slotResults?.[key]?.credited ?? [];
          const typed = String(answers[key] ?? "").trim();
          const ok = submitted && credited.length > 0;
          const bad = submitted && !ok;
          return (
            <div key={key} className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-secondary text-sm font-semibold text-foreground">
                {key}
              </span>
              <span className="relative flex-1">
                <input
                  value={answers[key] ?? ""}
                  onChange={(e) => setValue(key, e.target.value)}
                  readOnly={submitted}
                  placeholder="your answer"
                  aria-label={`Answer ${key}`}
                  className={cx(
                    "w-full rounded-xl border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/25 read-only:opacity-90",
                    bad && typed ? "border-red-500/60" : ok ? "border-emerald-500/60" : "border-border/60"
                  )}
                />
                {ok && <Check className="absolute right-2.5 top-2.5 size-4 text-emerald-600" />}
                {bad && typed && <X className="absolute right-2.5 top-2.5 size-4 text-red-500" />}
              </span>
            </div>
          );
        })}
      </div>

      {!exam && !submitted && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!hasAnyDistinctEntry(answers) || saving}
            onClick={() => onSubmit?.(answers)}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Check Answer
          </button>
        </div>
      )}

      {!exam && submitted && result && (
        <div className="space-y-2">
          <div
            role="status"
            className={cx(
              "flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 text-sm",
              result.isCorrect
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : result.score > 0
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                  : "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
            )}
          >
            <span className="flex items-center gap-2 font-medium">
              {result.isCorrect ? (
                <>
                  <CircleCheck className="size-4 shrink-0" />
                  {result.score} of {result.maxMarks} marks
                </>
              ) : (
                <>
                  <CircleX className="size-4 shrink-0" />
                  {result.score} of {result.maxMarks} marks
                </>
              )}
            </span>
            <span className="text-xs">
              {result.credited.length
                ? `Credited: ${result.credited.map((c) => c.display).join(", ")}`
                : "Nothing credited yet."}
            </span>
          </div>

          {result.duplicates.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {result.duplicates.map((d) => d.display).join(", ")} counted once only.
            </p>
          )}
          {result.excludedFound.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {result.excludedFound.join(", ")} cannot earn a mark here: the question rules them out.
            </p>
          )}
          {!result.isCorrect && (
            <p className="text-xs text-muted-foreground">
              Mark scheme: {result.expected.join(" / ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
