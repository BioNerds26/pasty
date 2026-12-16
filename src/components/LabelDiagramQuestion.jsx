// src/components/LabelDiagramQuestion.jsx
import { useMemo } from "react";
import { Check, CircleCheck, CircleX, X } from "lucide-react";
import {
  gradeLabelDiagram,
  hasAnyLabelEntry,
  isLabelCorrect,
  normalizeLabelDiagramOptions,
} from "../lib/labelDiagram";
import { cx } from "../lib/utils";

export default function LabelDiagramQuestion({
  question,
  answers = {},
  onChangeAnswers,
  submitted = false,
  exam = false,
  onSubmit,
  saving = false,
}) {
  const { labels } = useMemo(() => normalizeLabelDiagramOptions(question?.options), [question?.options]);
  const result = useMemo(
    () => (submitted ? gradeLabelDiagram(question, answers) : null),
    [submitted, question, answers]
  );

  if (!labels.length) {
    return (
      <div className="mt-6 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
        This question has no labels set up yet.
      </div>
    );
  }

  function setValue(letter, value) {
    if (submitted) return;
    onChangeAnswers?.({ ...answers, [letter]: value });
  }

  return (
    <div className="mt-6 space-y-4">
      <p className="text-xs text-muted-foreground">Write the name of each labelled part in its box.</p>

      <div className="grid gap-3 sm:grid-cols-2">
        {labels.map((label) => {
          const ok = submitted && isLabelCorrect(label, answers[label.letter]);
          const bad = submitted && !ok;
          const expected = result?.labelResults?.[label.letter]?.expected || label.displayAnswer;
          return (
            <div key={label.id} className="space-y-1">
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-secondary text-sm font-semibold text-foreground">
                  {label.letter}
                </span>
                <span className="relative flex-1">
                  <input
                    value={answers[label.letter] ?? ""}
                    onChange={(e) => setValue(label.letter, e.target.value)}
                    readOnly={submitted}
                    placeholder="name of the part"
                    aria-label={`Name of the part labelled ${label.letter}`}
                    className={cx(
                      "w-full rounded-xl border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/25 read-only:opacity-90",
                      bad ? "border-red-500/60" : ok ? "border-emerald-500/60" : "border-border/60"
                    )}
                  />
                  {ok && <Check className="absolute right-2.5 top-2.5 size-4 text-emerald-600" />}
                  {bad && <X className="absolute right-2.5 top-2.5 size-4 text-red-500" />}
                </span>
              </div>
              {submitted && bad && expected && (
                <p className="pl-12 text-xs text-muted-foreground">
                  Correct answer: <span className="font-medium text-foreground">{expected}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>

      {!exam && !submitted && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!hasAnyLabelEntry(answers) || saving}
            onClick={() => onSubmit?.(answers)}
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
                Correct! Every part named accurately.
              </>
            ) : (
              <>
                <CircleX className="size-4 shrink-0" />
                {result.correctLabels} of {result.totalLabels} parts named correctly.
              </>
            )}
          </span>
          <span className="font-semibold">
            Score: {result.score} / {result.maxMarks} {result.maxMarks === 1 ? "mark" : "marks"}
          </span>
        </div>
      )}
    </div>
  );
}
