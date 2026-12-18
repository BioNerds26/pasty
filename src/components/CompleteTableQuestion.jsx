// src/components/CompleteTableQuestion.jsx
import { useMemo, useState } from "react";
import { Check, CircleCheck, CircleX, RotateCcw, X } from "lucide-react";
import {
  gradeCompleteTable,
  hasAnyTableEntry,
  normalizeCompleteTableOptions,
} from "../lib/completeTable";
import { cx } from "../lib/utils";

export default function CompleteTableQuestion({
  question,
  answers = {},
  onChangeAnswers,
  submitted = false,
  checking = false,
  secondOpinionAccepted = null,
  exam = false,
  onSubmit,
  saving = false,
}) {
  const { headings, rows, choiceBank } = useMemo(
    () => normalizeCompleteTableOptions(question?.options),
    [question?.options]
  );

  const [activeChoiceCellId, setActiveChoiceCellId] = useState(null);
  const locked = submitted || checking;

  const result = useMemo(
    () =>
      submitted
        ? gradeCompleteTable(question, answers, { secondOpinionAccepted })
        : null,
    [submitted, question, answers, secondOpinionAccepted]
  );

  function setCellValue(cellId, value) {
    if (locked) return;
    const next = { ...answers, [cellId]: value };
    if (!String(value ?? "").trim()) delete next[cellId];
    onChangeAnswers(next);
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Complete each row below.</span>
        {!submitted && hasAnyTableEntry(answers) && (
          <button
            type="button"
            onClick={() => onChangeAnswers({})}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <RotateCcw className="size-3.5" /> Clear all
          </button>
        )}
      </div>

      {/* Heading cells: the top row of the table, when the paper asks the student to write it
          ("headings to include the test and the drink identified"). They are ordinary cells, so
          they are drawn with the same inputs and marked by the same matcher as any other. A table
          that declares none draws nothing here, which is every table that existed before this. */}
      {headings.length > 0 && (
        <div data-table-headings className="rounded-xl border border-border/60 bg-card p-4">
          <p className="mb-3 text-xs font-medium text-muted-foreground">
            Write the headings for your table.
          </p>
          <div className={cx("grid gap-3", headings.length > 1 && "sm:grid-cols-2")}>
            {headings.map((cell) => {
              const val = answers[cell.id] ?? "";
              const cellRes = result?.cellResults?.[cell.id];
              const choices = cell.choices?.length ? cell.choices : choiceBank;
              const tone = !submitted
                ? "border-border/70 bg-background focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
                : cellRes?.isCorrect
                  ? "border-emerald-500 bg-emerald-500/10"
                  : "border-red-500 bg-red-500/10";

              return (
                <div key={cell.id} className="space-y-1.5">
                  <label className="block text-xs font-medium text-muted-foreground">{cell.label}</label>
                  {cell.kind === "choice" && choices.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {choices.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          disabled={locked}
                          aria-pressed={val === opt}
                          onClick={() => setCellValue(cell.id, val === opt ? "" : opt)}
                          className={cx(
                            "rounded-lg border px-3 py-1.5 text-sm transition disabled:cursor-default",
                            val === opt
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border/70 bg-card hover:border-primary/60"
                          )}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className={cx("flex items-center gap-2 rounded-xl border px-3 py-2.5 transition", tone)}>
                      <input
                        type="text"
                        value={val}
                        disabled={locked}
                        onChange={(e) => setCellValue(cell.id, e.target.value)}
                        placeholder={cell.placeholder}
                        autoComplete="off"
                        className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/60 disabled:cursor-default"
                      />
                      {submitted &&
                        (cellRes?.isCorrect ? (
                          <Check className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <X className="size-4 shrink-0 text-red-600 dark:text-red-400" />
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {rows.map((row, rIdx) => {
          const givenCells = row.cells.filter((c) => c.kind === "given");
          const inputCells = row.cells.filter((c) => c.kind !== "given");

          return (
            <div
              key={row.id}
              className="rounded-xl border border-border/60 bg-muted/25 p-4 transition"
            >
              {/* رأس الكارت: رقم صغير + القيمة المعطاة بشكل بارز وواضح */}
              <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-border/50 pb-2.5">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-bold text-muted-foreground">
                  {rIdx + 1}
                </span>
                {givenCells.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {givenCells.map((gc) => (
                      <div key={gc.id} className="flex flex-wrap items-baseline gap-1.5 text-sm">
                        <span className="text-xs text-muted-foreground">{gc.label}:</span>
                        <strong className="font-semibold text-foreground">{gc.text}</strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-muted-foreground">
                    {row.title || `Row ${rIdx + 1}`}
                  </span>
                )}
              </div>

              {/* الخانات المطلوب ملؤها */}
              <div className={cx("grid gap-3", inputCells.length > 1 && "sm:grid-cols-2")}>
                {inputCells.map((cell) => {
                  const val = answers[cell.id] ?? "";
                  const cellRes = result?.cellResults?.[cell.id];
                  const isActiveChoice = activeChoiceCellId === cell.id;
                  const choices = cell.choices?.length ? cell.choices : choiceBank;

                  const toneClass = !submitted
                    ? isActiveChoice
                      ? "border-primary ring-2 ring-primary/20 bg-background"
                      : "border-border/70 bg-background focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
                    : cellRes?.isCorrect
                      ? "border-emerald-500 bg-emerald-500/10"
                      : "border-red-500 bg-red-500/10";

                  return (
                    <div
                      key={cell.id}
                      className={cx(
                        "space-y-1.5",
                        cell.kind === "choice" && inputCells.length > 1 && "sm:col-span-2"
                      )}
                    >
                      {cell.kind === "symbol" ? (
                        <span className="sr-only">{cell.label}</span>
                      ) : (
                        <label className="block text-xs font-medium text-muted-foreground">
                          {cell.label}
                        </label>
                      )}

                      {cell.kind === "symbol" ? (
                        <div className="flex items-center gap-2">
                          {(choices.length > 0 ? choices : ["\u2713", "\u2717"]).map((opt) => {
                            const picked = val === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={locked}
                                aria-pressed={picked}
                                aria-label={opt === "\u2713" ? "Correct" : opt === "\u2717" ? "Wrong" : opt}
                                onClick={() => setCellValue(cell.id, picked ? "" : opt)}
                                className={cx(
                                  "flex size-11 items-center justify-center rounded-xl border text-lg font-bold transition disabled:cursor-default",
                                  picked
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border/70 bg-card text-foreground hover:border-primary/60 hover:bg-primary/5",
                                  submitted && picked && (cellRes?.isCorrect ? "border-emerald-500 bg-emerald-500 text-white" : "border-red-500 bg-red-500 text-white")
                                )}
                              >
                                {opt}
                              </button>
                            );
                          })}
                          {submitted &&
                            (cellRes?.isCorrect ? (
                              <Check className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <X className="size-4 shrink-0 text-red-600 dark:text-red-400" />
                            ))}
                        </div>
                      ) : cell.kind === "short" ? (
                        <div className={cx("flex items-center gap-2 rounded-xl border px-3 py-2.5 transition", toneClass)}>
                          <input
                            type="text"
                            value={val}
                            disabled={locked}
                            onChange={(e) => setCellValue(cell.id, e.target.value)}
                            placeholder={cell.placeholder}
                            autoComplete="off"
                            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/60 disabled:cursor-default"
                          />
                          {submitted &&
                            (cellRes?.isCorrect ? (
                              <Check className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <X className="size-4 shrink-0 text-red-600 dark:text-red-400" />
                            ))}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() =>
                              setActiveChoiceCellId(isActiveChoice ? null : cell.id)
                            }
                            className={cx(
                              "flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition disabled:cursor-default",
                              toneClass
                            )}
                          >
                            <span className={val ? "text-foreground" : "text-muted-foreground/70"}>
                              {val || cell.placeholder}
                            </span>
                            {!locked && val && (
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCellValue(cell.id, "");
                                }}
                                className="rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                aria-label="Clear choice"
                              >
                                <X className="size-3.5" />
                              </span>
                            )}
                            {submitted &&
                              (cellRes?.isCorrect ? (
                                <Check className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <X className="size-4 shrink-0 text-red-600 dark:text-red-400" />
                              ))}
                          </button>

                          {!locked && isActiveChoice && choices.length > 0 && (
                            <div className="flex flex-wrap gap-2 rounded-xl border border-primary/30 bg-card p-3">
                              {choices.map((opt) => {
                                const picked = val === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => {
                                      setCellValue(cell.id, opt);
                                      setActiveChoiceCellId(null);
                                    }}
                                    className={cx(
                                      "rounded-lg border px-3 py-1.5 text-left text-xs font-medium transition sm:text-sm",
                                      picked
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-border/70 bg-muted/40 text-foreground hover:border-primary/60 hover:bg-primary/5"
                                    )}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      {submitted && !cellRes?.isCorrect && cellRes?.expected && (
                        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          Correct: <span className="underline">{cellRes.expected}</span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {!exam && checking && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 p-4 text-sm text-foreground"
        >
          <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          Checking your answers…
        </div>
      )}

      {!exam && !submitted && !checking && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!hasAnyTableEntry(answers) || saving}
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
                Excellent! All {result.totalCells} blanks are correct.
              </>
            ) : (
              <>
                <CircleX className="size-4 shrink-0" />
                {result.correctCells} of {result.totalCells} blanks correct — check the corrections above.
              </>
            )}
          </span>
          <span className="font-semibold">
            Score: {result.score} / {result.maxMarks}{" "}
            {result.maxMarks === 1 ? "mark" : "marks"}
          </span>
        </div>
      )}
    </div>
  );
}
