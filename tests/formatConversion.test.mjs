// The conversion rule, on real rows and real mark schemes from 0620/41.
// The safety property is the point: anything the row does not already carry stays as it is.

import test from "node:test";
import assert from "node:assert/strict";

import { numericAnswerFrom, planConversions, proposeConversion } from "../src/lib/formatConversion.js";

// 0620/41 May/June 2023 question 2(b)(iii): "Calculate the relative atomic mass of the element."
// Mark scheme: M1 = (70 × 63) + (30 × 65) ... M2 = 63.6 — process marks, so it must stay written.
const WITH_PROCESS = {
  id: "row-process",
  format: "written",
  max_marks: 2,
  stem: "Calculate the relative atomic mass of the element.",
  mark_scheme: "M1 = (70 x 63) + (30 x 65) or 6360 (1)\nM2 = 63.6 (1)",
};

// A one-mark calculation whose mark scheme prints only the answer.
const PLAIN_NUMBER = {
  id: "row-plain",
  format: "written",
  max_marks: 1,
  stem: "Calculate the mass of copper formed.",
  mark_scheme: "12",
};

test("a mark scheme with process marks is never turned into a number box", () => {
  const verdict = proposeConversion(WITH_PROCESS, "numeric");
  assert.equal(verdict.kind, "review");
  assert.match(verdict.reason, /process marks/);
});

test("a mark scheme that is one plain number converts, and carries the value", () => {
  const verdict = proposeConversion(PLAIN_NUMBER, "numeric");
  assert.equal(verdict.kind, "auto");
  assert.equal(verdict.options.value, 12);
  assert.equal(verdict.options.type, "numeric");
  assert.equal(verdict.options.valueMarks, 1);
});

test("a number with a unit keeps the unit", () => {
  const answer = numericAnswerFrom("1150 (%)");
  assert.equal(answer.ok, true);
  assert.equal(answer.options.value, 1150);
  assert.equal(answer.options.unit, "%");
});

test("two numbers in the mark scheme come back for a person", () => {
  const answer = numericAnswerFrom("12 g\n24 g");
  assert.equal(answer.ok, false);
  assert.match(answer.reason, /more than one number/);
});

test("a table or a diagram is never converted automatically", () => {
  assert.equal(proposeConversion({ ...PLAIN_NUMBER }, "complete_table").kind, "review");
  assert.equal(proposeConversion({ ...PLAIN_NUMBER }, "label_diagram").kind, "review");
  assert.equal(proposeConversion({ ...PLAIN_NUMBER }, "bank_selection").kind, "review");
});

test("a row already on the target format is skipped, not rewritten", () => {
  assert.equal(proposeConversion({ ...PLAIN_NUMBER, format: "numeric" }, "numeric").kind, "skip");
});

test("the plan separates what it can do from what a person must decide", () => {
  const rows = [PLAIN_NUMBER, WITH_PROCESS];
  const candidates = [
    { paper: "paper_4", session: "may_jun", variant: "41", part: "(a)", target_format: "numeric", source_code: "A" },
    { paper: "paper_4", session: "may_jun", variant: "41", part: "(b)", target_format: "numeric", source_code: "B" },
    { paper: "paper_4", session: "may_jun", variant: "41", part: "(z)", target_format: "numeric", source_code: "C" },
  ];
  const rowsWithLabels = [
    { ...PLAIN_NUMBER, paper: "paper_4", session: "may_jun", variant: "41", sub_label: "(a)" },
    { ...WITH_PROCESS, paper: "paper_4", session: "may_jun", variant: "41", sub_label: "(b)" },
  ];
  const plan = planConversions(rowsWithLabels, candidates);
  assert.equal(plan.auto.length, 1);
  assert.equal(plan.review.length, 1);
  assert.equal(plan.unmatched.length, 1);
  assert.equal(plan.auto[0].id, "row-plain");
  assert.equal(plan.review[0].id, "row-process");
  assert.equal(rows.length, 2);
});
