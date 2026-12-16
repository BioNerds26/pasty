// tests/tickTableScoring.test.mjs
// node --test tests/tickTableScoring.test.mjs
//
// Tick tables are scored today by net_ticks: netCorrect = max(0, TP - FP), then
// score = round(netCorrect / totalTargetTicks * maxMarks). Published mark schemes show that
// this mis-marks both ways. These tests pin the current numbers first (so it is clear what is
// live), then pin the opt-in model that matches the papers.

import test from "node:test";
import assert from "node:assert/strict";

import { gradeTickTable, normalizeTickTableOptions } from "../src/lib/tickTable.js";

const table = (rows, extra = {}) => ({
  max_marks: extra.maxMarks ?? rows.length,
  options: {
    columns: ["tick"],
    scoringMode: extra.scoringMode ?? "net_ticks",
    ...extra.options,
    rows: rows.map((text) => ({ text, correct: [0] })),
  },
});

/* ------------------------------ what is live today ------------------------------ */

test("live behaviour, unchanged when a row sets no new option: 1 right and 1 wrong scores 0", () => {
  const q = table(["a", "b"], { maxMarks: 2 });
  const r = gradeTickTable(q, { 0: [0], 1: [1] });
  assert.equal(r.score, 0);
  assert.equal(r.model, "legacy");
});

test("4 targets with max_marks 2 no longer over-marks either way", () => {
  const q = table(["a", "b", "c", "d"], { maxMarks: 2 });
  // Floored, not rounded: 3 of 4 is 1.5 marks, and 1.5 does not buy 2.
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0], 2: [0] }).score, 1, "3 of 4 is 1 mark, not full marks");
  assert.equal(gradeTickTable(q, { 0: [0] }).score, 0, "1 of 4 is half a mark, which is no mark");
  assert.equal(gradeTickTable(q, {}).score, 0);
});

test("per_row no longer rounds a 3-row, 2-mark ladder up at 1 correct", () => {
  const q = table(["a", "b", "c"], { maxMarks: 2, scoringMode: "per_row" });
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0], 2: [0] }).score, 2);
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0] }).score, 1);
  assert.equal(gradeTickTable(q, { 0: [0] }).score, 0, "the scheme says 0 here");
});

/* ------------------------------ the opt-in model ------------------------------ */

test("tolerance model: the formula exactly as specified, one mark per correct tick", () => {
  // tolerance 0 means every wrong tick deducts, so 1 right + 1 wrong is 0.
  const zero = table(["a", "b"], { maxMarks: 2, options: { tolerance: 0 } });
  const r = gradeTickTable(zero, { 0: [0], 1: [1] });
  assert.equal(r.model, "tolerance");
  assert.equal(r.score, 0);
  assert.equal(r.deducted, 1);

  // tolerance 1 lets the first wrong tick through, so the correct tick keeps its mark.
  const one = table(["a", "b"], { maxMarks: 2, options: { tolerance: 1 } });
  assert.equal(gradeTickTable(one, { 0: [0], 1: [1] }).score, 1);
});

test("tolerance model: deduction starts only past the tolerance the scheme states", () => {
  const q = table(["a", "b", "c", "d"], { maxMarks: 4, options: { tolerance: 1 } });
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0], 2: [0], 3: [1] }).score, 3, "3 right, 1 wrong, inside the allowance");
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0], 2: [1], 3: [1] }).score, 1, "2 right, 2 wrong: one deduction");
});

test("deductWrongTicks false: 0610 principle 3, marks are not deducted for errors", () => {
  const q = table(["a", "b", "c", "d"], {
    maxMarks: 4,
    options: { tolerance: 0, deductWrongTicks: false },
  });
  const r = gradeTickTable(q, { 0: [0], 1: [0], 2: [0], 3: [1] });
  assert.equal(r.score, 3, "three correct ticks, no deduction");
  assert.equal(r.deducted, 0);
});

test("deductWrongTicks false on its own is enough to enter the model", () => {
  // An admin who sets only "no deduction" must not silently get the legacy maths.
  const q = table(["a", "b"], { maxMarks: 2, options: { deductWrongTicks: false } });
  const r = gradeTickTable(q, { 0: [0], 1: [1] });
  assert.equal(r.model, "tolerance");
  assert.equal(r.score, 1, "the correct tick keeps its mark");
  assert.equal(r.deducted, 0);
  assert.equal(normalizeTickTableOptions(q.options).tolerance, null, "no tolerance was set");
});

test("tolerance model never exceeds max_marks and never goes below zero", () => {
  const q = table(["a", "b"], { maxMarks: 1, options: { tolerance: 0 } });
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0] }).score, 1);
  assert.equal(gradeTickTable(q, { 0: [1], 1: [1] }).score, 0);
});

test("thresholds ladder: 0610/31 M/J 2026 4(b) on a per_row table", () => {
  const q = table(["a", "b", "c"], {
    maxMarks: 2,
    scoringMode: "per_row",
    options: { thresholds: [{ min: 3, marks: 2 }, { min: 2, marks: 1 }] },
  });
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0], 2: [0] }).score, 2);
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0] }).score, 1);
  assert.equal(gradeTickTable(q, { 0: [0] }).score, 0, "one correct earns nothing, as the scheme says");
  assert.equal(gradeTickTable(q, {}).score, 0);
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0], 2: [0] }).isCorrect, true);
});

test("thresholds ladder on a net_ticks table where max_marks is below the number of targets", () => {
  const q = table(["a", "b", "c", "d"], {
    maxMarks: 2,
    options: { tolerance: 0, thresholds: [{ min: 4, marks: 2 }, { min: 2, marks: 1 }] },
  });
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0], 2: [0], 3: [0] }).score, 2);
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0], 2: [0] }).score, 1, "3 of 4 is not full marks");
  assert.equal(gradeTickTable(q, { 0: [0] }).score, 0, "1 of 4 earns nothing");
});

test("a ladder row cannot award more than max_marks", () => {
  const q = table(["a", "b"], { maxMarks: 1, options: { thresholds: [{ min: 2, marks: 3 }] } });
  assert.equal(gradeTickTable(q, { 0: [0], 1: [0] }).score, 1);
});

/* ------------------------------ option parsing ------------------------------ */

test("normalizeTickTableOptions: the new options are absent unless the row sets them", () => {
  const plain = normalizeTickTableOptions({ columns: ["tick"], rows: [{ text: "a", correct: [0] }] });
  assert.equal(plain.tolerance, null);
  assert.equal(plain.thresholds, null);
  assert.equal(plain.deductWrongTicks, true);

  const set = normalizeTickTableOptions({
    columns: ["tick"],
    tolerance: "0",
    deductWrongTicks: false,
    thresholds: [{ min: 2, marks: 1 }, { min: 3, marks: 2 }],
    rows: [{ text: "a", correct: [0] }],
  });
  assert.equal(set.tolerance, 0);
  assert.equal(set.deductWrongTicks, false);
  assert.deepEqual(set.thresholds, [{ min: 3, marks: 2 }, { min: 2, marks: 1 }], "sorted high to low");
});

test("a row with neither option keeps the exact legacy numbers it has today", () => {
  const q = table(["a", "b", "c"], { maxMarks: 3 });
  for (const sel of [{}, { 0: [0] }, { 0: [0], 1: [0] }, { 0: [0], 1: [0], 2: [0] }, { 0: [1], 1: [1] }]) {
    const legacy = gradeTickTable(q, sel);
    assert.equal(legacy.model, "legacy");
    const net = Math.max(0, legacy.truePositives - legacy.falsePositives);
    assert.equal(legacy.score, Math.min(3, Math.round((net / 3) * 3)));
  }
});
