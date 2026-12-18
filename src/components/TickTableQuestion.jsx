import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, CircleCheck, CircleX, X } from "lucide-react";
import {
  countGivenTicks,
  countTotalTicks,
  gradeTickTable,
  hasAnyTick,
  normalizeTickTableOptions,
} from "../lib/tickTable";
import { cx } from "../lib/utils";

export default function TickTableQuestion({
  question,
  selection = {},
  onChangeSelection,
  submitted = false,
  exam = false,
  onSubmit,
  saving = false,
}) {
  const { statementHeader, columns, onePerRow, maxTicks, rows, tolerance, thresholds, deductWrongTicks } =
    useMemo(() => normalizeTickTableOptions(question?.options), [question?.options]);

  // Is there more table than screen? Measured, not guessed: the hint and the fade only exist when the
  // table really does extend past the edge, and they go away as soon as it does not.
  const scrollRef = useRef(null);
  const [moreToScroll, setMoreToScroll] = useState(false);
  const measureScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setMoreToScroll(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
  };
  useEffect(() => {
    measureScroll();
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measureScroll);
    observer.observe(el);
    return () => observer.disconnect();
  }, [columns.length, rows.length]);


  // A converted row scores the way its mark scheme does, and 0610 mark schemes state that
  // marks are not deducted for errors. The wording has to match, or the page promises a
  // deduction the paper does not make.
  const deductsWrongTicks = tolerance !== null || thresholds ? deductWrongTicks : true;

  // Boxes the paper has already ticked for the student, as a worked example.
  const givenTicks = useMemo(() => countGivenTicks(question?.options), [question?.options]);

  const isSingleColumn = columns.length === 1;
  const locked = submitted;
  const totalTicks = countTotalTicks(selection);

  const result = useMemo(
    () => (submitted ? gradeTickTable(question, selection) : null),
    [submitted, question, selection]
  );

  function toggleCell(rowIdx, colIdx) {
    if (locked) return;
    // A given box is not the student's to place.
    const rowForCell = rows.find((r) => r.id === rowIdx);
    if (rowForCell?.given?.includes(colIdx)) return;
    const currentCols = Array.isArray(selection[rowIdx]) ? selection[rowIdx] : [];
    const exists = currentCols.includes(colIdx);

    let nextCols;
    if (exists) {
      nextCols = currentCols.filter((c) => c !== colIdx);
    } else if (onePerRow) {
      nextCols = [colIdx];
    } else {
      nextCols = [...currentCols, colIdx].sort((a, b) => a - b);
    }

    const nextSelection = { ...selection };
    if (nextCols.length === 0) {
      delete nextSelection[rowIdx];
    } else {
      nextSelection[rowIdx] = nextCols;
    }
    onChangeSelection(nextSelection);
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {isSingleColumn
            ? "Click a row to tick (✓) the box"
            : onePerRow
              ? "Tick (✓) one column per row"
              : "Tick (✓) the appropriate box(es)"}
        </span>
        {maxTicks && !submitted && (
          <span>
            Selected: <strong className="text-foreground">{totalTicks}</strong> / {maxTicks}
            {givenTicks > 0 && (
              <span className="text-muted-foreground"> · {givenTicks} given on the paper</span>
            )}
          </span>
        )}
      </div>

      {!submitted && maxTicks && totalTicks > maxTicks && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="size-4 shrink-0" />
          <span>
            You ticked {totalTicks} boxes, but only {maxTicks} are needed —{" "}
            {deductsWrongTicks ? "extra wrong ticks will deduct marks." : "extra ticks do not earn marks."}
          </span>
        </div>
      )}

      {/* On a phone a tick table with three long column names cannot fit: the names are the question
          and must not be shortened. So it scrolls, and it says so, because a column off the screen
          with no hint is the difference between a hard question and an unanswerable one. */}
      <div className="relative">
        <div
          ref={scrollRef}
          onScroll={measureScroll}
          className="min-w-0 max-w-full overflow-x-auto rounded-xl border border-border/60 bg-card"
        >
        <table className="w-full border-collapse text-left text-sm sm:text-base">
          <thead>
            <tr className="border-b border-border/60 bg-muted/60 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="px-3 py-3 sm:px-4">{statementHeader || "Statement"}</th>
              {columns.map((col, cIdx) => (
                <th
                  key={cIdx}
                  className="min-w-16 border-l border-border/60 px-2 py-3 text-center sm:min-w-24 sm:px-3"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((row) => {
              const pickedCols = Array.isArray(selection[row.id]) ? selection[row.id] : [];

              return (
                <tr
                  key={row.id}
                  onClick={() => isSingleColumn && toggleCell(row.id, 0)}
                  className={cx(
                    "transition-colors",
                    isSingleColumn && !locked && "cursor-pointer hover:bg-muted/40"
                  )}
                >
                  <td className="break-words px-3 py-3.5 leading-snug text-foreground sm:px-4">{row.text}</td>

                  {columns.map((_, cIdx) => {
                    const isGiven = row.given?.includes(cIdx);
                    const isChecked = pickedCols.includes(cIdx);
                    const isTarget = row.correct.includes(cIdx);

                    // Drawn as given, not as ticked by the student: a filled primary box says "you
                    // did this", and the first thing a student does with one is try to untick it.
                    if (isGiven) {
                      return (
                        <td
                          key={cIdx}
                          className="border-l border-border/60 bg-muted/40 px-2 py-3 text-center select-none sm:px-3"
                        >
                          <span
                            role="img"
                            aria-label={`${row.text} - ${columns[cIdx]}: given on the paper`}
                            className="mx-auto inline-flex size-8 items-center justify-center rounded-lg border-2 border-border bg-muted text-muted-foreground"
                          >
                            <Check className="size-4 stroke-[2.75]" />
                          </span>
                        </td>
                      );
                    }

                    let cellBg = "";
                    let boxClass = isChecked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background hover:border-foreground/40";

                    if (submitted) {
                      if (isChecked && isTarget) {
                        cellBg = "bg-emerald-500/10";
                        boxClass = "border-emerald-500 bg-emerald-500 text-white";
                      } else if (isChecked && !isTarget) {
                        cellBg = "bg-red-500/10";
                        boxClass = "border-red-500 bg-red-500 text-white";
                      } else if (!isChecked && isTarget) {
                        cellBg = "bg-amber-500/10";
                        boxClass =
                          "border-2 border-dashed border-emerald-500 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400";
                      } else {
                        boxClass = "border-border/50 bg-background opacity-50";
                      }
                    }

                    return (
                      <td
                        key={cIdx}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCell(row.id, cIdx);
                        }}
                        className={cx(
                          "border-l border-border/60 px-2 py-3 text-center select-none sm:px-3",
                          !locked && "cursor-pointer hover:bg-muted/40",
                          cellBg
                        )}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isChecked}
                          aria-label={`${row.text} - ${columns[cIdx]}`}
                          disabled={locked}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCell(row.id, cIdx);
                          }}
                          className={cx(
                            "tap mx-auto inline-flex size-8 items-center justify-center rounded-lg border-2 transition disabled:cursor-default",
                            boxClass
                          )}
                        >
                          {isChecked ? (
                            submitted && !isTarget ? (
                              <X className="size-4 stroke-[2.75]" />
                            ) : (
                              <Check className="size-4 stroke-[2.75]" />
                            )
                          ) : submitted && isTarget ? (
                            <Check className="size-4 stroke-[2.5]" />
                          ) : null}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
        {moreToScroll && (
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-10 rounded-r-xl bg-gradient-to-l from-card via-card/80 to-transparent"
            aria-hidden="true"
          />
        )}
      </div>
      {moreToScroll && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          More columns to the right: swipe the table sideways.
        </p>
      )}

      {!exam && !submitted && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!hasAnyTick(selection) || saving}
            onClick={() => onSubmit?.(selection)}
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
                Correct! All boxes ticked accurately.
              </>
            ) : result.scoringMode === "net_ticks" && (result.deducted ?? result.falsePositives) > 0 ? (
              <>
                <CircleX className="size-4 shrink-0" />
                {result.deducted ?? result.falsePositives} extra wrong tick
                {(result.deducted ?? result.falsePositives) > 1 ? "s" : ""}{" "}
                deducted {(result.deducted ?? result.falsePositives) > 1 ? "marks" : "a mark"}.
              </>
            ) : (
              <>
                <CircleX className="size-4 shrink-0" />
                Not quite — check the highlighted boxes above.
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