import { useMemo, useRef, useState } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { cx } from "../lib/utils";
import { gradeBalance, gradeComplete, gradeEquation, parseEquation } from "../lib/equation";

// The symbols a Paper 4 equation needs and a phone keyboard cannot type. Tapping one inserts it at
// the cursor, so a student never has to know that "->" means an arrow.
const SYMBOLS = ["→", "⇌", "+", "(", ")", "(aq)", "(s)", "(l)", "(g)", "⁺", "⁻", "₂", "₃", "₄"];

// The placeholder says the SHAPE of the answer, never an example. A worked example here is a
// giveaway: "2ZnO, 4NO2, O2, 12H2O" was the answer to a question in the bank, printed in the empty
// box of a student who had not answered yet. The count comes from the skeleton, so a balance with
// four coefficients asks for four numbers instead of the three a hand-written hint guessed.
function blankCount(question) {
  const skeleton = question?.options?.skeleton ?? {};
  const count = (terms) =>
    (Array.isArray(terms) ? terms : []).filter((term) => term?.given !== true).length;
  return count(skeleton.left) + count(skeleton.right);
}

function placeholderFor(question, mode) {
  const blanks = blankCount(question);
  if (mode === "balance") return blanks ? `${blanks} معاملات بالترتيب، مفصولة بفاصلة` : "المعاملات بالترتيب";
  if (mode === "complete") return blanks ? `${blanks} فراغات بالترتيب` : "الأنواع الناقصة بالترتيب";
  return "اكتب المعادلة كاملة";
}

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
          // A chunk that is only digits is a coefficient, and it may be two digits: "12H2O" splits
          // into 12 and H2O, and a bare "12" is the coefficient 12, not 1 with the formula "2".
          if (/^\d+$/.test(chunk)) return { coef: Number(chunk), formula: "" };
          const match = /^(\d+)(.+)$/.exec(chunk);
          return { coef: match ? Number(match[1]) : 1, formula: match ? match[2] : chunk };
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
          placeholder={placeholderFor(question, mode)}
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
