// src/lib/missAnswer.js
// What the right answer was, for a question the visitor got wrong.
//
// The /try result screen can tell a student they lost two marks and which chapter it was in, and that is a
// scoreboard, not a diagnosis: they still do not know what the answer was. Every format already stores its
// answer in the row - correct pairs for matching, the ticked columns for a tick table, the accepted text for
// each editable cell of a complete table - so this file reads that data into one shape the screen can draw.
//
// Nothing here authors content and nothing guesses: when a row genuinely has no answer data the answer comes
// back as "scheme" (the row's mark scheme text, if it has one) or "none", and the screen says so plainly.

import { normalizeMatchingOptions } from "./matching.js";
import { normalizeTickTableOptions } from "./tickTable.js";
import { normalizeCompleteTableOptions } from "./completeTable.js";

const text = (v) => String(v ?? "").trim();

// A multiple-choice answer can be worth more than the letter when the options are rows of a table, so the
// option's own text comes back with it whenever the row carries one.
function optionText(rawOptions, key) {
  let parsed = rawOptions;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return "";
    }
  }
  if (Array.isArray(parsed)) {
    const hit = parsed.find((o) => o && typeof o === "object" && text(o.key) === text(key));
    return hit ? text(hit.text) : "";
  }
  if (parsed && typeof parsed === "object") {
    const hit = parsed[text(key)];
    if (Array.isArray(hit)) return hit.map(text).filter(Boolean).join(" · ");
    if (typeof hit === "string") return text(hit);
  }
  return "";
}

// The shape the screen draws:
//   { kind: "option", letter, text }                      multiple choice
//   { kind: "pairs", pairs: [{ left, right }] }           matching
//   { kind: "ticks", columns, rows: [{ text, ticked }] }  tick table
//   { kind: "cells", rows: [{ title, cells: [{ label, answer, marks }] }] }  complete table
//   { kind: "scheme" }                                    no answer data: the mark scheme is the answer
//   { kind: "none" }                                      no answer data and no scheme either
export function missAnswer(question) {
  const format = text(question?.format);
  const scheme = text(question?.mark_scheme);

  if (format === "mcq" || format === "mcq_table") {
    const letter = text(question?.correct_option);
    if (!letter) return scheme ? { kind: "scheme" } : { kind: "none" };
    return { kind: "option", letter, text: optionText(question?.options, letter) };
  }

  if (format === "matching") {
    const o = normalizeMatchingOptions(question?.options);
    const pairs = o.correctPairs
      .map(([l, r]) => ({ left: o.left[l], right: o.right[r] }))
      .filter((p) => p.left && p.right);
    if (pairs.length > 0) return { kind: "pairs", pairs };
    return scheme ? { kind: "scheme" } : { kind: "none" };
  }

  if (format === "tick_table") {
    const o = normalizeTickTableOptions(question?.options);
    const rows = o.rows
      .map((r) => ({
        text: r.text,
        // Given boxes are not the student's to place, so they are not something they missed.
        ticked: r.correct
          .filter((i) => !(r.given ?? []).includes(i))
          .map((i) => o.columns[i])
          .filter(Boolean),
      }))
      .filter((r) => r.text);
    if (rows.length > 0 && rows.some((r) => r.ticked.length > 0)) {
      return { kind: "ticks", columns: o.columns, rows };
    }
    return scheme ? { kind: "scheme" } : { kind: "none" };
  }

  if (format === "complete_table") {
    const o = normalizeCompleteTableOptions(question?.options);
    const rows = o.rows
      .map((r) => ({
        // The row's name is its title, or failing that the text already printed in the row's given cells
        // ("group 1"), which is what tells a reader which cell this answer belongs in.
        title:
          r.title ||
          r.cells
            .filter((c) => c.kind === "given")
            .map((c) => text(c.text))
            .filter(Boolean)
            .join(" · "),
        cells: r.cells
          .filter((c) => c.kind !== "given")
          .map((c) => ({ label: c.label, answer: text(c.displayAnswer), marks: c.marks })),
      }))
      .filter((r) => r.cells.length > 0);
    const any = rows.some((r) => r.cells.some((c) => c.answer));
    if (rows.length > 0 && any) return { kind: "cells", rows };
    return scheme ? { kind: "scheme" } : { kind: "none" };
  }

  return scheme ? { kind: "scheme" } : { kind: "none" };
}

// Whether a row can show its own answer, without building the whole shape. Used to count the rows that
// still need their answer data filled in.
export function hasOwnAnswer(question) {
  const kind = missAnswer(question).kind;
  return kind !== "scheme" && kind !== "none";
}
