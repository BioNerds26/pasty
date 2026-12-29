import { useMemo, useState } from "react";
import { Check, ChevronDown, CircleCheck, CircleX } from "lucide-react";
import { cx } from "../lib/utils";
import {
  acceptedKeys,
  chipLabel,
  gradeBankSelection,
  normalizeBankSelection,
  splitChemText,
} from "../lib/bankSelection";

// A printed formula keeps its counts below the line: H<sub>2</sub>O, not H2O. The split lives in the
// library so it can be tested; this only turns its segments into elements.
function ChemText({ text }) {
  return splitChemText(text).map((seg, index) => {
    if (seg.t === "sub") return <sub key={index}>{seg.v}</sub>;
    if (seg.t === "sup") return <sup key={index}>{seg.v}</sup>;
    return <span key={index}>{seg.v}</span>;
  });
}

// One printed list, one row of chips per part.
//
// The list is drawn once for the group and collapses after the first pick, because ten equations
// above six parts is a wall on a phone. Chips are never disabled: the paper says "may be used
// once, more than once, or not at all", and a disabled chip teaches the student the wrong rule.
//
// Everything the student reads in the bank is chemistry, so it renders inside an LTR isolate: in an
// Arabic page a bare "Fe3+ + 3OH– → Fe(OH)3" mirrors the arrow and scrambles the charges.
export default function BankSelectionQuestion({
  question,
  selected = null,
  onSelect,
  exam = false,
  review = false,
  groupRows = null,
}) {
  const { bank, keyLabel, bankHeader, allowReuse } = useMemo(
    () => normalizeBankSelection(question?.options),
    [question?.options]
  );
  const [open, setOpen] = useState(true);

  const locked = review || (!exam && Boolean(selected));
  const result = useMemo(() => gradeBankSelection(question, selected), [question, selected]);
  const accepted = acceptedKeys(question);

  return (
    <div className="mt-4 space-y-3">
      {bank.length > 0 && (
        <div className="rounded-xl border border-border/60 bg-muted/30">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-start"
          >
            <span className="text-xs font-medium text-muted-foreground">
              {bankHeader || "The list"}
              {!allowReuse && " · each item may be used once"}
            </span>
            <ChevronDown
              className={cx("size-4 shrink-0 text-muted-foreground transition", open && "rotate-180")}
            />
          </button>

          {open && (
            <ul className="space-y-1.5 px-3 pb-3">
              {bank.map((item) => (
                <li key={item.key} className="flex items-start gap-2 text-sm leading-6">
                  {keyLabel === "letter" && (
                    <span className="mt-0.5 inline-flex min-w-6 shrink-0 items-center justify-center rounded-md bg-background px-1.5 text-xs font-semibold text-muted-foreground">
                      {item.key}
                    </span>
                  )}
                  <span
                    dir="ltr"
                    style={{ unicodeBidi: "isolate" }}
                    className="min-w-0 flex-1 text-start text-foreground"
                  >
                    <ChemText text={item.text} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* The paper reads A, B, C ... left to right, and a letter bank must keep that order on an
          Arabic page: in an RTL row the same chips render J to A and the letter the student taps
          is not the letter they read. */}
      <div
        role="radiogroup"
        aria-label="Pick one item from the list"
        dir={keyLabel === "letter" || keyLabel === "number" ? "ltr" : undefined}
        className="flex flex-wrap gap-2"
      >
        {bank.map((item) => {
          const isChosen = selected === item.key;
          const isAnswer = review && accepted.includes(item.key);
          const isWrongPick = review && isChosen && !isAnswer;
          return (
            <button
              key={item.key}
              type="button"
              role="radio"
              aria-checked={isChosen}
              disabled={locked && !review}
              onClick={() => onSelect?.(item.key)}
              className={cx(
                "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition",
                isAnswer && "border-emerald-500 bg-emerald-500/5 text-emerald-700",
                isWrongPick && "border-red-500 bg-red-500/5 text-red-700",
                !isAnswer && !isWrongPick && isChosen && "border-primary bg-primary/5 text-primary",
                !isAnswer && !isWrongPick && !isChosen && "border-border/60 bg-card hover:border-foreground/25"
              )}
            >
              {isAnswer && <CircleCheck className="size-4" />}
              {isWrongPick && <CircleX className="size-4" />}
              {!isAnswer && !isWrongPick && isChosen && <Check className="size-4" />}
              <span dir="ltr" style={{ unicodeBidi: "isolate" }} className="truncate">
                {keyLabel === "letter" || keyLabel === "number" ? item.key : <ChemText text={chipLabel(item, keyLabel)} />}
              </span>
            </button>
          );
        })}
      </div>

      {review && result.resolved && (
        <p className="text-xs text-muted-foreground">
          You picked <span className="font-medium text-foreground">{result.resolved.key}</span>:{" "}
          <span dir="ltr" style={{ unicodeBidi: "isolate" }} className="text-foreground">
            <ChemText text={result.resolved.text} />
          </span>
        </p>
      )}
    </div>
  );
}
