import { useMemo, useRef, useState } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { cx } from "../lib/utils";
import { gradeEquation, parseEquation } from "../lib/equation";

// The symbols a Paper 4 equation needs and a phone keyboard cannot type. Tapping one inserts it at
// the cursor, so a student never has to know that "->" means an arrow.
const SYMBOLS = ["→", "⇌", "+", "(", ")", "(aq)", "(s)", "(l)", "(g)", "⁺", "⁻", "₂", "₃", "₄"];

// "write": the student types the equation, the mark scheme's accepted forms decide.
//
// The answer box is LTR whatever the page direction is: an Arabic page would otherwise mirror the
// arrow and put the products before the reactants.
export default function EquationAnswer({ question, value = "", onChange, review = false }) {
  const [draft, setDraft] = useState(value ?? "");
  const inputRef = useRef(null);
  const mode = question?.options?.mode ?? "write";

  const result = useMemo(() => gradeEquation(question, value || draft), [question, value, draft]);
  const parsed = useMemo(() => parseEquation(draft), [draft]);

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

  const showResult = review && Boolean(value || draft);

  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          dir="ltr"
          style={{ unicodeBidi: "isolate" }}
          value={draft}
          disabled={review}
          onChange={(event) => setText(event.target.value)}
          placeholder="H2 + O2 → H2O"
          className={cx(
            "min-h-11 w-full rounded-lg border bg-card px-3 text-start text-sm outline-none",
            showResult && result.isCorrect && "border-emerald-500",
            showResult && !result.isCorrect && "border-red-500",
            !showResult && "border-border/60 focus:border-foreground/25"
          )}
        />
        {showResult &&
          (result.isCorrect ? (
            <CircleCheck className="size-5 shrink-0 text-emerald-600" />
          ) : (
            <CircleX className="size-5 shrink-0 text-red-600" />
          ))}
      </div>

      {!review && (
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

      {!review && draft && !parsed && (
        <p className="text-xs text-muted-foreground">
          This does not read as an equation yet. Use one arrow, with the reactants on its left.
        </p>
      )}

      {showResult && !result.isCorrect && (
        <p className="text-xs text-muted-foreground">
          Your answer: <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{draft}</span>
          {question?.options?.displayAnswer ? (
            <>
              {" · "}Mark scheme:{" "}
              <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{question.options.displayAnswer}</span>
            </>
          ) : null}
        </p>
      )}

      {mode === "write" && !question?.options?.accepted?.length && (
        <p className="text-xs text-red-600">
          This question has no accepted answer stored, so it cannot be marked by rule.
        </p>
      )}
    </div>
  );
}
