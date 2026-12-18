import { useMemo } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { cx } from "../lib/utils";

const ROW_KEYS = ["A", "B", "C", "D"];

function parseTableOptions(rawOptions) {
  let obj = rawOptions;
  if (typeof obj === "string") {
    try {
      obj = JSON.parse(obj);
    } catch {
      obj = {};
    }
  }
  obj = obj && typeof obj === "object" ? obj : {};
  const headers = Array.isArray(obj.headers) ? obj.headers : [];
  const rows = ROW_KEYS.map((key) => ({
    key,
    cells: Array.isArray(obj[key]) ? obj[key] : [],
  })).filter((r) => r.cells.length > 0);

  const colCount = Math.max(
    headers.length,
    ...rows.map((r) => r.cells.length),
    0
  );

  const normalizedHeaders = Array.from({ length: colCount }, (_, i) => headers[i] ?? "");
  const normalizedRows = rows.map((r) => ({
    key: r.key,
    cells: Array.from({ length: colCount }, (_, i) => r.cells[i] ?? ""),
  }));

  return { headers: normalizedHeaders, rows: normalizedRows };
}

export default function McqTableQuestion({
  question,
  selected = null,
  onSelect,
  exam = false,
  review = false,
}) {
  const { headers, rows } = useMemo(
    () => parseTableOptions(question?.options),
    [question?.options]
  );

  const locked = review || (!exam && Boolean(selected));
  const mcqCorrect = selected && selected === question?.correct_option;

  function rowState(key) {
    if (exam) return selected === key ? "chosen" : "idle";
    if (!selected && !review) return "idle";
    if (key === question?.correct_option) return "correct";
    if (key === selected) return "wrong";
    return "dim";
  }

  return (
    <div className="mt-8 space-y-4">
      {!locked && (
        <p className="text-xs text-muted-foreground">
          Click the row (A, B, C, or D) that matches the correct combination.
        </p>
      )}

      <div
        role="radiogroup"
        aria-label="Answer options table"
        className="min-w-0 max-w-full overflow-x-auto [contain:paint] rounded-xl border border-border/60 bg-card"
      >
        <table className="w-full border-collapse text-center text-xs sm:text-base">
          <thead>
            <tr className="border-b border-border/60 bg-muted/60 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="w-10 px-2 py-3 text-left sm:w-16 sm:px-4">Option</th>
              {headers.map((header, idx) => (
                <th
                  key={idx}
                  className="border-l border-border/60 px-2 py-3 text-center sm:px-4"
                >
                  {header}
                </th>
              ))}
              <th className="w-8 border-l border-border/60 px-1 py-3 text-center sm:w-12 sm:px-2">
                <span className="sr-only">Status</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map(({ key, cells }) => {
              const state = rowState(key);

              const rowClass = {
                idle: "bg-card hover:bg-muted/40 cursor-pointer",
                chosen: "bg-primary/5 cursor-pointer",
                correct: "bg-emerald-500/10 text-foreground",
                wrong: "bg-red-500/10 text-foreground",
                dim: "bg-card opacity-60",
              }[state];

              const badgeClass = {
                idle: "bg-muted text-muted-foreground",
                chosen: "bg-primary/15 text-primary ring-1 ring-primary",
                correct: "bg-emerald-500 text-white",
                wrong: "bg-red-500 text-white",
                dim: "bg-muted text-muted-foreground",
              }[state];

              return (
                <tr
                  key={key}
                  role="radio"
                  tabIndex={locked ? -1 : 0}
                  aria-checked={selected === key}
                  aria-disabled={locked}
                  onClick={() => !locked && onSelect?.(key)}
                  onKeyDown={(e) => {
                    if (!locked && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      onSelect?.(key);
                    }
                  }}
                  className={cx("transition-colors outline-none", rowClass)}
                >
                  <td className="px-2 py-3.5 text-left sm:px-4">
                    <span
                      className={cx(
                        "inline-flex size-8 items-center justify-center rounded-lg text-sm font-semibold transition",
                        badgeClass
                      )}
                    >
                      {key}
                    </span>
                  </td>

                  {cells.map((val, cIdx) => (
                    <td
                      key={cIdx}
                      className="border-l border-border/60 px-2 py-3.5 leading-snug sm:px-4"
                    >
                      {val}
                    </td>
                  ))}

                  <td className="border-l border-border/60 px-1 py-3.5 text-center sm:px-2">
                    {state === "correct" && (
                      <CircleCheck className="mx-auto size-5 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {state === "wrong" && (
                      <CircleX className="mx-auto size-5 text-red-600 dark:text-red-400" />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!exam && (selected || review) && (
        <div
          role="status"
          className={cx(
            "rounded-xl border p-4 text-sm",
            !selected
              ? "border-border bg-muted/50 text-foreground"
              : mcqCorrect
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
          )}
        >
          {!selected ? (
            <strong>
              You didn't answer this one. The correct answer is {question.correct_option}.
            </strong>
          ) : mcqCorrect ? (
            <strong>Correct! +{question.max_marks} mark</strong>
          ) : (
            <strong>
              Not quite. The correct answer is {question.correct_option}.
            </strong>
          )}
        </div>
      )}
    </div>
  );
}