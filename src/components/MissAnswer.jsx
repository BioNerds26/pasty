// src/components/MissAnswer.jsx
// The right answer, drawn under a miss on the /try result screen.
//
// Every format that can be marked by the app also stores its answer, so the screen can show it instead of
// only the marks it cost. What comes out of the row is in lib/missAnswer.js; this file only draws it.
// Written questions are not here: their answer is the mark scheme, which the result screen already opens.

import { missAnswer } from "../lib/missAnswer";

const box = "mt-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2";

// A complete-table cell's own label is often the placeholder the student saw ("your answer"), which tells a
// reader nothing about which cell this is. When the label is one of those, the row's title names the cell.
const GENERIC_LABEL = /^(your answer|answer|type answer\.{0,3}|tap to choose\.{0,3})$/i;
const cellName = (cell, row) => (GENERIC_LABEL.test(String(cell.label ?? "").trim()) ? row.title || "" : cell.label);
const label = "text-[11px] font-medium uppercase tracking-wider text-muted-foreground";

export default function MissAnswer({ question }) {
  const answer = missAnswer(question);

  if (answer.kind === "option") {
    return (
      <p className="mt-1.5 text-sm text-muted-foreground">
        The answer is <strong className="font-semibold text-foreground">{answer.letter}</strong>
        {answer.text ? <span> — {answer.text}</span> : null}.
      </p>
    );
  }

  if (answer.kind === "pairs") {
    return (
      <div className={box}>
        <p className={label}>The correct pairs</p>
        <ul className="mt-1.5 space-y-1 text-sm">
          {answer.pairs.map((pair, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-1.5">
              <span className="font-medium">{pair.left}</span>
              <span aria-hidden="true" className="text-muted-foreground">
                &rarr;
              </span>
              <span>{pair.right}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (answer.kind === "ticks") {
    const oneColumn = answer.columns.length <= 1;
    return (
      <div className={box}>
        <p className={label}>Which rows should be ticked</p>
        <ul className="mt-1.5 space-y-1 text-sm">
          {answer.rows.map((row, i) => {
            const ticked = row.ticked.length > 0;
            return (
              <li key={i} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded border text-[11px] font-bold ${
                    ticked
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-border bg-background text-transparent"
                  }`}
                >
                  ✓
                </span>
                <span className="flex-1">
                  {row.text}
                  {ticked && !oneColumn ? (
                    <span className="text-muted-foreground"> — tick {row.ticked.join(", ")}</span>
                  ) : null}
                  {!ticked ? <span className="text-muted-foreground"> — leave blank</span> : null}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-1.5 text-xs text-muted-foreground">A filled box is a row that earns a tick.</p>
      </div>
    );
  }

  if (answer.kind === "cells") {
    return (
      <div className={box}>
        <p className={label}>What goes in the empty cells</p>
        <div className="mt-1.5 space-y-2">
          {answer.rows.map((row, i) => (
            <div key={i}>
              {row.title ? <p className="text-sm font-medium">{row.title}</p> : null}
              <ul className="mt-0.5 space-y-1 text-sm">
                {row.cells.map((cell, j) => (
                  <li key={j} className="flex flex-wrap items-baseline gap-x-1.5">
                    {cellName(cell, row) && cellName(cell, row) !== row.title ? (
                      <span className="text-muted-foreground">{cellName(cell, row)}:</span>
                    ) : null}
                    <span className="font-medium">{cell.answer || "—"}</span>
                    {cell.marks > 0 ? (
                      <span className="text-xs text-muted-foreground">
                        ({cell.marks} {cell.marks === 1 ? "mark" : "marks"})
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (answer.kind === "scheme") {
    return (
      <p className="mt-1.5 text-sm text-muted-foreground">
        This question's answer is the mark scheme below.
      </p>
    );
  }

  return null;
}
