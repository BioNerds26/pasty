// src/components/ComparisonPairsQuestion.jsx
import { useMemo } from "react";
import { Check, CircleCheck, CircleX, X } from "lucide-react";
import {
  gradeComparison,
  hasAnyComparisonEntry,
  normalizeComparisonOptions,
} from "../lib/comparisonPairs";
import { cx } from "../lib/utils";

export default function ComparisonPairsQuestion({
  question,
  answers = {},
  onChangeAnswers,
  submitted = false,
  exam = false,
  onSubmit,
  saving = false,
}) {
  const { groups, leftLabel, rightLabel } = useMemo(
    () => normalizeComparisonOptions(question?.options),
    [question?.options]
  );
  const result = useMemo(
    () => (submitted ? gradeComparison(question, answers) : null),
    [submitted, question, answers]
  );

  function setRow(group, index, patch) {
    if (submitted) return;
    const rows = Array.isArray(answers[group.id]) ? [...answers[group.id]] : [];
    const current = group.mode === "pair" ? { left: "", right: "" } : "";
    rows[index] =
      group.mode === "pair" ? { ...(rows[index] ?? current), ...patch } : patch.text ?? "";
    onChangeAnswers?.({ ...answers, [group.id]: rows });
  }

  if (!groups.length) {
    return (
      <div className="mt-6 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
        This question has no comparison set up yet.
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-5">
      {groups.map((group) => {
        const rows = Array.isArray(answers[group.id]) ? answers[group.id] : [];
        const groupResult = result?.groupResults?.find((g) => g.id === group.id);
        return (
          <section key={group.id} className="space-y-2">
            {group.label && (
              <h3 className="text-sm font-semibold">{group.label}</h3>
            )}
            {group.mode === "pair" ? (
              <div className="space-y-2">
                <div className="hidden gap-2 text-xs font-medium text-muted-foreground sm:grid sm:grid-cols-2">
                  <span>{leftLabel || "A"}</span>
                  <span>{rightLabel || "B"}</span>
                </div>
                {Array.from({ length: group.rows }, (_, i) => {
                  const row = rows[i] ?? {};
                  const rowResult = groupResult?.rows?.find((r) => r.row === i);
                  const ok = submitted && rowResult?.creditedId;
                  return (
                    <div key={i} className="grid gap-2 sm:grid-cols-2">
                      <span className="relative">
                        <span className="mb-1 block text-xs font-medium text-muted-foreground sm:hidden">
                          {leftLabel || "A"}
                        </span>
                        <input
                          value={row.left ?? ""}
                          onChange={(e) => setRow(group, i, { left: e.target.value })}
                          readOnly={submitted}
                          placeholder="what you see"
                          aria-label={`${group.label} row ${i + 1}, ${leftLabel || "left"}`}
                          className={cx(
                            "w-full rounded-xl border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/25 read-only:opacity-90",
                            ok ? "border-emerald-500/60" : "border-border/60"
                          )}
                        />
                        {ok && <Check className="absolute right-2.5 top-2.5 size-4 text-emerald-600" />}
                      </span>
                      <span className="relative">
                        <span className="mb-1 block text-xs font-medium text-muted-foreground sm:hidden">
                          {rightLabel || "B"}
                        </span>
                        <input
                          value={row.right ?? ""}
                          onChange={(e) => setRow(group, i, { right: e.target.value })}
                          readOnly={submitted}
                          placeholder="what you see"
                          aria-label={`${group.label} row ${i + 1}, ${rightLabel || "right"}`}
                          className={cx(
                            "w-full rounded-xl border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/25 read-only:opacity-90",
                            ok ? "border-emerald-500/60" : "border-border/60"
                          )}
                        />
                        {ok && <Check className="absolute right-2.5 top-2.5 size-4 text-emerald-600" />}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {Array.from({ length: group.rows }, (_, i) => {
                  const rowResult = groupResult?.rows?.find((r) => r.row === i);
                  const ok = submitted && rowResult?.creditedId;
                  return (
                    <span key={i} className="relative block">
                      <input
                        value={typeof rows[i] === "string" ? rows[i] : ""}
                        onChange={(e) => setRow(group, i, { text: e.target.value })}
                        readOnly={submitted}
                        placeholder="one point"
                        aria-label={`${group.label} row ${i + 1}`}
                        className={cx(
                          "w-full rounded-xl border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/25 read-only:opacity-90",
                          ok ? "border-emerald-500/60" : "border-border/60"
                        )}
                      />
                      {ok && <Check className="absolute right-2.5 top-2.5 size-4 text-emerald-600" />}
                    </span>
                  );
                })}
              </div>
            )}
            {submitted && groupResult && (
              <p className="text-xs text-muted-foreground">
                {groupResult.label || group.id}: {groupResult.score} of {groupResult.cap} marks
              </p>
            )}
          </section>
        );
      })}

      {!exam && !submitted && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!hasAnyComparisonEntry(answers) || saving}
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
              <CircleCheck className="size-4 shrink-0" />
            ) : (
              <CircleX className="size-4 shrink-0" />
            )}
            Score: {result.score} / {result.maxMarks}{" "}
            {result.maxMarks === 1 ? "mark" : "marks"}
          </span>
          {result.duplicates.length > 0 && (
            <span className="text-xs">
              {result.duplicates.map((d) => d.display).join(", ")} counted once only.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
