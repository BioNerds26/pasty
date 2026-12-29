import { useState } from "react";
import { CheckCircle2, CirclePlay, Eye, EyeOff, Trash2, XCircle } from "lucide-react";

import { chapterLabel } from "../lib/analytics";
import { pointsOf } from "../lib/markScheme";
import { normalizeOptions, paperShort, sessionLabel } from "../lib/practice";
import { normalizeBankSelection } from "../lib/bankSelection";
import { BANK_SELECTION, resolveQuestionKind } from "../lib/questionKind";
import { cx } from "../lib/utils";
import Card from "./Card";
import KeywordText from "./KeywordText";

function sourceOf(q) {
  if (!q?.year) return null;
  return `${q.session ? sessionLabel(q.session) + " " : ""}${q.year}${q.variant ? ` · V${q.variant}` : ""}`;
}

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
  const rows = ["A", "B", "C", "D"]
    .map((key) => ({
      key,
      cells: Array.isArray(obj[key]) ? obj[key] : [],
    }))
    .filter((r) => r.cells.length > 0);

  const colCount = Math.max(headers.length, ...rows.map((r) => r.cells.length), 0);
  return {
    headers: Array.from({ length: colCount }, (_, i) => headers[i] ?? ""),
    rows: rows.map((r) => ({
      key: r.key,
      cells: Array.from({ length: colCount }, (_, i) => r.cells[i] ?? ""),
    })),
  };
}

export default function RevisionQuestionItem({
  question: q,
  topic,
  lastAttempt = null,
  onPlayVideo,
  onRemove = null,
}) {
  const [revealed, setRevealed] = useState(false);

  if (!q) return null;

  const isMcq = q.format === "mcq";
  const isMcqTable = q.format === "mcq_table";
  // A rule-marked row is written in the column, so without this the revision card would show the
  // question and no answer at all.
  const kind = resolveQuestionKind(q);
  const bank = normalizeBankSelection(q?.options);
  const acceptedKeys = bank.accepted.length
    ? bank.accepted.map(String)
    : q?.correct_option
      ? [String(q.correct_option)]
      : [];
  const isAnyMcq = isMcq || isMcqTable;
  const options = isMcq ? normalizeOptions(q.options) : [];
  const tableData = isMcqTable ? parseTableOptions(q.options) : { headers: [], rows: [] };
  const points = !isAnyMcq ? pointsOf(q) : [];
  const source = sourceOf(q);
  const previousWrong = lastAttempt?.selected_option && !lastAttempt.is_correct ? lastAttempt.selected_option : null;

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      {/* Header badges */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="rounded-full bg-accent px-2.5 py-1 text-accent-foreground">
            {paperShort(q.paper)}
          </span>
          {topic && (
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {chapterLabel(topic)}
            </span>
          )}
          {source && (
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {source}
            </span>
          )}
          {!isAnyMcq && q.max_marks && (
            <span className="rounded-full border border-border/60 px-2.5 py-1 text-muted-foreground">
              {q.max_marks} {q.max_marks === 1 ? "mark" : "marks"}
            </span>
          )}
        </div>
      </div>

      {/* Question stem & images */}
      <div className="space-y-3">
        <p className="whitespace-pre-line text-sm font-medium leading-relaxed">
          {q.stem?.trim() || "Picture question (see figure below)"}
        </p>
        {Array.isArray(q.stem_image_urls) && q.stem_image_urls.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {q.stem_image_urls.map((url, idx) => (
              <img
                key={idx}
                src={url}
                alt={`Question figure ${idx + 1}`}
                loading="lazy"
                className="max-h-64 rounded-xl border border-border/60 bg-white object-contain p-1"
              />
            ))}
          </div>
        )}
      </div>

      {/* MCQ Options (always shown neutrally first; highlighted when revealed) */}
      {isMcq && options.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {options.map((opt) => {
            const isCorrect = revealed && opt.key === q.correct_option;
            const isUserWrong = revealed && previousWrong === opt.key && opt.key !== q.correct_option;
            return (
              <li
                key={opt.key}
                className={cx(
                  "flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition",
                  isCorrect
                    ? "border-emerald-500 bg-emerald-500/10 text-foreground"
                    : isUserWrong
                      ? "border-red-500/70 bg-red-500/10 text-foreground"
                      : "border-border/60 bg-background/60 text-foreground/90"
                )}
              >
                <span
                  className={cx(
                    "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-bold",
                    isCorrect
                      ? "bg-emerald-500 text-white"
                      : isUserWrong
                        ? "bg-red-500 text-white"
                        : "bg-muted text-muted-foreground"
                  )}
                >
                  {opt.key}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="leading-snug">{opt.text}</span>
                  {isCorrect && (
                    <span className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5" /> Correct answer
                    </span>
                  )}
                  {isUserWrong && (
                    <span className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400">
                      <XCircle className="size-3.5" /> Your previous pick
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Printed list (pick from a bank): the item the mark scheme accepts is the answer */}
      {kind === BANK_SELECTION && bank.bank.length > 0 && (
        <div className="space-y-2">
          {bank.bankHeader && <p className="text-xs text-muted-foreground">{bank.bankHeader}</p>}
          <ul className="grid gap-2 sm:grid-cols-2">
            {bank.bank.map((item) => {
              const isCorrect = revealed && acceptedKeys.includes(item.key);
              return (
                <li
                  key={item.key}
                  className={cx(
                    "flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition",
                    isCorrect
                      ? "border-emerald-500 bg-emerald-500/10 text-foreground"
                      : "border-border/60 bg-background/60 text-foreground/90"
                  )}
                >
                  <span
                    className={cx(
                      "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-bold",
                      isCorrect ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {bank.keyLabel === "letter" || bank.keyLabel === "number" ? item.key : item.label}
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">{item.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Table MCQ Options (always shown neutrally first; highlighted when revealed) */}
      {isMcqTable && tableData.rows.length > 0 && (
        <div className="min-w-0 max-w-full overflow-x-auto rounded-xl border border-border/60 bg-background/60">
          <table className="w-full border-collapse text-center text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border/60 bg-muted/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="w-14 px-3 py-2.5 text-left">Option</th>
                {tableData.headers.map((hdr, idx) => (
                  <th key={idx} className="border-l border-border/60 px-3 py-2.5 text-center">
                    {hdr}
                  </th>
                ))}
                {revealed && <th className="w-10 border-l border-border/60 px-2 py-2.5" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {tableData.rows.map((row) => {
                const isCorrect = revealed && row.key === q.correct_option;
                const isUserWrong = revealed && previousWrong === row.key && row.key !== q.correct_option;
                return (
                  <tr
                    key={row.key}
                    className={cx(
                      "transition-colors",
                      isCorrect
                        ? "bg-emerald-500/10 text-foreground"
                        : isUserWrong
                          ? "bg-red-500/10 text-foreground"
                          : "text-foreground/90"
                    )}
                  >
                    <td className="px-3 py-2.5 text-left">
                      <span
                        className={cx(
                          "inline-flex size-6 items-center justify-center rounded-md text-xs font-bold",
                          isCorrect
                            ? "bg-emerald-500 text-white"
                            : isUserWrong
                              ? "bg-red-500 text-white"
                              : "bg-muted text-muted-foreground"
                        )}
                      >
                        {row.key}
                      </span>
                    </td>
                    {row.cells.map((val, cIdx) => (
                      <td key={cIdx} className="border-l border-border/60 px-3 py-2.5 leading-snug">
                        {val}
                      </td>
                    ))}
                    {revealed && (
                      <td className="border-l border-border/60 px-2 py-2.5 text-center">
                        {isCorrect && (
                          <CheckCircle2
                            aria-label="Correct answer"
                            className="mx-auto size-4 text-emerald-600 dark:text-emerald-400"
                          />
                        )}
                        {isUserWrong && (
                          <XCircle
                            aria-label="Your previous pick"
                            className="mx-auto size-4 text-red-600 dark:text-red-400"
                          />
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Picture-only MCQ / Table MCQ revealed answer fallback */}
      {revealed &&
        ((isMcq && options.length === 0) || (isMcqTable && tableData.rows.length === 0)) &&
        q.correct_option && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-sm">
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              Correct answer: {q.correct_option}
            </span>
            {previousWrong && (
              <span className="ml-3 text-xs text-red-600 dark:text-red-400">
                (Your previous pick: {previousWrong})
              </span>
            )}
          </div>
        )}

      {/* Written / Theory Mark Scheme (shown when revealed) */}
      {revealed && !isAnyMcq && (
        <div className="space-y-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/[0.06] p-3.5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Mark Scheme
            </span>
            {lastAttempt?.marks_awarded != null && q.max_marks && (
              <span className="text-xs font-medium text-muted-foreground">
                Your last score: {Number(lastAttempt.marks_awarded)} / {q.max_marks}
              </span>
            )}
          </div>
          {points.length > 0 ? (
            <ul className="list-disc space-y-1.5 pl-5 leading-relaxed marker:text-emerald-600">
              {points.map((pt, i) => (
                <li key={i}>
                  <KeywordText text={pt} />
                </li>
              ))}
            </ul>
          ) : q.mark_scheme ? (
            <p className="whitespace-pre-line leading-relaxed">
              <KeywordText text={q.mark_scheme} />
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">No written mark scheme text for this question.</p>
          )}
          {Array.isArray(q.mark_scheme_image_urls) && q.mark_scheme_image_urls.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {q.mark_scheme_image_urls.map((url, idx) => (
                <img
                  key={idx}
                  src={url}
                  alt={`Mark scheme ${idx + 1}`}
                  loading="lazy"
                  className="max-h-56 rounded-lg border border-border/60 bg-white object-contain p-1"
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
        <button
          type="button"
          onClick={() => setRevealed((v) => !v)}
          className={cx(
            "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition",
            revealed
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-border bg-card text-foreground hover:bg-muted"
          )}
        >
          {revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          {revealed ? "Hide answer" : "Show answer"}
        </button>

        {q.video_url && (
          <button
            type="button"
            onClick={() => onPlayVideo(q)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90"
          >
            <CirclePlay className="size-3.5" /> Video explanation
          </button>
        )}

        {onRemove && (
          <button
            type="button"
            onClick={() => onRemove(q.id)}
            aria-label="Remove bookmark"
            className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-medium text-muted-foreground transition hover:border-red-500/50 hover:text-red-600"
          >
            <Trash2 className="size-3.5" /> Remove
          </button>
        )}
      </div>
    </Card>
  );
}