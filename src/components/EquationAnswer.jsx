import { useMemo, useRef, useState } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { cx } from "../lib/utils";
import { gradeBalance, gradeComplete, gradeEquation, parseEquation } from "../lib/equation";

// The symbols a Paper 4 equation needs and a phone keyboard cannot type. Tapping one inserts it at
// the cursor, so a student never has to know that "->" means an arrow.
const SYMBOLS = ["→", "⇌", "+", "(", ")", "(aq)", "(s)", "(l)", "(g)", "⁺", "⁻", "₂", "₃", "₄"];

const PLACEHOLDER = {
  balance: "5, 4, 6",
  complete: "2ZnO, 4NO2, O2, 12H2O",
  write: "H2 + O2 → H2O",
};

// The three equation shapes share one box. The box is LTR whatever the page direction is: an Arabic
// page would otherwise mirror the arrow and put the products before the reactants.
export default function EquationAnswer({
  question,
  value = "",
  onChange,
  onSubmit,
  submitted = false,
  exam = false,
  review = false,
}) {
  const [draft, setDraft] = useState(value ?? "");
  const inputRef = useRef(null);
  const mode = question?.options?.mode ?? "write";

  const text = value || draft;
  const showResult = review || submitted;
  const result = useMemo(() => {
    if (!showResult) return null;
    if (mode === "balance") {
      const coefficients = String(text).split(/[\s,]+/).filter(Boolean).map(Number);
      return gradeBalance(question, coefficients);
    }
    if (mode === "complete") {
      const answers = String(text)
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((chunk) => {
          const match = /^(\d*)(.+)$/.exec(chunk);
          return { coef: match && match[1] ? Number(match[1]) : 1, formula: match ? match[2] : chunk };
        });
      return gradeComplete(question, answers);
    }
    return gradeEquation(question, text);
  }, [question, text, mode, showResult]);

  const parsed = useMemo(() => (mode === "write" && draft ? parseEquation(draft) : true), [draft, mode]);

  const setText = (next) => {
    setDraft(next);
    onChange?.(next);
  };

  const insert = (symbol) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? draft.length;
    const end = el?.selectionEnd ?? draft.length;
    const next = `${draft.slice(0, start)}${symbol}${draft.slice(end)}`;
    setText(next);
    requestAnimationFrame(() => {
      const caret = start + symbol.length;
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  };

  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          dir="ltr"
          style={{ unicodeBidi: "isolate" }}
          value={draft}
          disabled={review || submitted}
          onChange={(event) => setText(event.target.value)}
          placeholder={PLACEHOLDER[mode] ?? PLACEHOLDER.write}
          className={cx(
            "min-h-11 w-full rounded-lg border bg-card px-3 text-start text-sm outline-none",
            showResult && result?.isCorrect && "border-emerald-500",
            showResult && result && !result.isCorrect && "border-red-500",
            !showResult && "border-border/60 focus:border-foreground/25"
          )}
        />
        {showResult &&
          result &&
          (result.isCorrect ? (
            <CircleCheck className="size-5 shrink-0 text-emerald-600" />
          ) : (
            <CircleX className="size-5 shrink-0 text-red-600" />
          ))}
      </div>

      {!review && !submitted && mode === "write" && (
        <div className="flex flex-wrap gap-1.5" dir="ltr">
          {SYMBOLS.map((symbol) => (
            <button
              key={symbol}
              type="button"
              onClick={() => insert(symbol)}
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md border border-border/60 bg-muted/40 px-2 text-sm hover:border-foreground/25"
            >
              {symbol}
            </button>
          ))}
        </div>
      )}

      {!review && !submitted && mode !== "write" && (
        <p className="text-xs text-muted-foreground">
          {mode === "balance"
            ? "اكتب معاملات الفراغات بالترتيب، مفصولة بفاصلة. المعامل ١ يتكتب 1."
            : "اكتب الأنواع الناقصة بالترتيب، وكل واحد بمعامله لو مش ١."}
        </p>
      )}

      {!review && !submitted && draft && mode === "write" && !parsed && (
        <p className="text-xs text-muted-foreground">
          This does not read as an equation yet. Use one arrow, with the reactants on its left.
        </p>
      )}

      {!review && !submitted && onSubmit && (
        <button
          type="button"
          onClick={() => onSubmit(text)}
          disabled={!String(text).trim()}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          تحقّق
        </button>
      )}

      {showResult && result && !result.isCorrect && (
        <p className="text-xs text-muted-foreground">
          إجابتك: <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{text}</span>
          {question?.options?.displayAnswer ? (
            <>
              {" · "}المفتاح:{" "}
              <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{question.options.displayAnswer}</span>
            </>
          ) : null}
        </p>
      )}

      {exam && <span className="hidden">{exam}</span>}
    </div>
  );
}
