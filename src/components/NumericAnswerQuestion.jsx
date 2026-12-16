// src/components/NumericAnswerQuestion.jsx
import { useMemo } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import {
  gradeNumericAnswer,
  hasAnyNumericEntry,
  normalizeNumericOptions,
} from "../lib/numericAnswer";
import { cx } from "../lib/utils";

export default function NumericAnswerQuestion({
  question,
  answer = {},
  onChangeAnswer,
  submitted = false,
  exam = false,
  onSubmit,
  saving = false,
}) {
  const options = useMemo(
    () => normalizeNumericOptions(question?.options),
    [question?.options]
  );
  const result = useMemo(
    () => (submitted ? gradeNumericAnswer(question, answer) : null),
    [submitted, question, answer]
  );

  function setValue(patch) {
    if (submitted) return;
    onChangeAnswer?.({ ...answer, ...patch });
  }

  const needsUnit = options.unitMarks > 0;

  return (
    <div className="mt-6 space-y-4">
      <p className="text-xs text-muted-foreground">
        Work it out, then type the final answer. The mark scheme's own rounding is accepted.
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex-1 min-w-[10rem]">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Answer</span>
          <input
            inputMode="decimal"
            value={answer.value ?? ""}
            onChange={(e) => setValue({ value: e.target.value })}
            readOnly={submitted}
            placeholder="number"
            className={cx(
              "w-full rounded-xl border bg-background px-3 py-2.5 text-base tabular-nums outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/25 read-only:opacity-90",
              submitted && result && !result.valueOk ? "border-red-500/60" : "border-border/60"
            )}
          />
        </label>
        {needsUnit && (
          <label className="w-32">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Unit</span>
            <input
              value={answer.unit ?? ""}
              onChange={(e) => setValue({ unit: e.target.value })}
              readOnly={submitted}
              placeholder="unit"
              className={cx(
                "w-full rounded-xl border bg-background px-3 py-2.5 text-base outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/25 read-only:opacity-90",
                submitted && result && !result.unitOk ? "border-red-500/60" : "border-border/60"
              )}
            />
          </label>
        )}
      </div>

      {!exam && !submitted && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!hasAnyNumericEntry(answer) || saving}
            onClick={() => onSubmit?.(answer)}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Check Answer
          </button>
        </div>
      )}

      {!exam && submitted && result && (
        <div
          role="status"
          className={cx(
            "space-y-1 rounded-xl border p-4 text-sm",
            result.answerComplete
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : result.score > 0
                ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                : "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
            <span className="flex items-center gap-2">
              {result.answerComplete ? (
                <CircleCheck className="size-4 shrink-0" />
              ) : (
                <CircleX className="size-4 shrink-0" />
              )}
              {result.score} of {result.autoMax} answer {result.autoMax === 1 ? "mark" : "marks"}
            </span>
            {!result.valueOk && (
              <span className="text-xs">Mark scheme: {result.displayAnswer}</span>
            )}
          </div>
          {result.methodMarksToSelfMark > 0 && (
            <p className="text-xs">
              {result.methodMarksToSelfMark}{" "}
              {result.methodMarksToSelfMark === 1 ? "mark is" : "marks are"} for your working. Check
              those against the mark scheme below.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
