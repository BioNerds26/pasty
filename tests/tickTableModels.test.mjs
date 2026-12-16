// tests/tickTableModels.test.mjs
// node --test tests/tickTableModels.test.mjs
//
// tick_table now carries three models: the original scaling (legacy), the opt-in tolerance and
// deductWrongTicks model, and the opt-in thresholds ladder, all merged on main before this patch.
// This patch adds per_column and floors the two legacy paths. These tests hold the existing
// models still, and pin the new mode on top of them.

import test from "node:test";
import assert from "node:assert/strict";

import { gradeTickTable } from "../src/lib/tickTable.js";

const table = (options) => ({
  max_marks: options.max_marks ?? 2,
  options: {
    columns: options.columns ?? ["A"],
    rows: options.rows,
    ...Object.fromEntries(
      Object.entries(options).filter(
        ([k]) => !["max_marks", "columns", "rows"].includes(k)
      )
    ),
  },
});

const fourRows = [
  { text: "r1", correct: [0] },
  { text: "r2", correct: [0] },
  { text: "r3", correct: [0] },
  { text: "r4", correct: [0] },
];

/* ------------------------------ the existing models are untouched ------------------------------ */

test("tolerance and deductWrongTicks still score the way main made them", () => {
  // three target ticks hit, two wrong ticks, tolerance 1, so one wrong tick is deducted
  const question = table({
    max_marks: 3,
    rows: fourRows,
    tolerance: 1,
    deductWrongTicks: true,
  });
  const selection = { 0: [0], 1: [0], 2: [0], 3: [0, 1] };
  const result = gradeTickTable(question, selection);
  assert.equal(result.model, "tolerance");
  assert.equal(result.truePositives, 4, "row 4 has its target tick too");
  assert.equal(result.falsePositives, 1);
  assert.equal(result.deducted, 0, "one wrong tick is inside the tolerance of one");
  assert.equal(result.credited, 4);
  assert.equal(result.score, 3, "credited marks are capped at the question's marks");
});

test("deductWrongTicks false still awards the ticks that were hit", () => {
  const question = table({
    max_marks: 3,
    rows: fourRows,
    deductWrongTicks: false,
  });
  const result = gradeTickTable(question, { 0: [0], 1: [0], 2: [0], 3: [0, 1] });
  assert.equal(result.model, "tolerance");
  assert.equal(result.deducted, 0, "a 0610 row deducts nothing");
  assert.equal(result.credited, 4);
  assert.equal(result.score, 3);
});

test("the thresholds ladder still returns its rung, not a scaled number", () => {
  const question = table({
    max_marks: 2,
    rows: fourRows,
    thresholds: [
      { min: 3, marks: 2 },
      { min: 2, marks: 1 },
    ],
  });
  const three = gradeTickTable(question, { 0: [0], 1: [0], 2: [0] });
  assert.equal(three.model, "thresholds");
  assert.equal(three.credited, 3);
  assert.equal(three.score, 2, "three correct ticks is the top rung");

  const two = gradeTickTable(question, { 0: [0], 1: [0] });
  assert.equal(two.score, 1, "two correct ticks is the lower rung");

  const one = gradeTickTable(question, { 0: [0] });
  assert.equal(one.score, 0, "below the lowest rung scores nothing");
});

test("the ladder path in per_row is still there", () => {
  const question = table({
    max_marks: 2,
    rows: fourRows,
    scoringMode: "per_row",
    thresholds: [
      { min: 3, marks: 2 },
      { min: 2, marks: 1 },
    ],
  });
  const result = gradeTickTable(question, { 0: [0], 1: [0], 2: [0] });
  assert.equal(result.scoringMode, "per_row");
  assert.equal(result.model, "thresholds");
  assert.equal(result.score, 2);
  assert.equal(result.isCorrect, true, "the top rung is full marks");
});

/* ------------------------------ the floor in the legacy paths ------------------------------ */

test("legacy per_row floors instead of rounding up", () => {
  const question = table({ max_marks: 2, rows: fourRows, scoringMode: "per_row" });
  const result = gradeTickTable(question, { 0: [0], 1: [0], 2: [0] });
  assert.equal(result.model, "legacy");
  assert.equal(Math.min(2, Math.round((3 / 4) * 2)), 2, "old: 1.5 rounded up to 2");
  assert.equal(result.score, 1);
  assert.equal(result.isCorrect, false);
});

test("legacy net_ticks floors instead of rounding up", () => {
  const question = table({ max_marks: 2, rows: fourRows });
  const result = gradeTickTable(question, { 0: [0], 1: [0], 2: [0] });
  assert.equal(result.model, "legacy");
  assert.equal(Math.min(2, Math.round((3 / 4) * 2)), 2, "old: 1.5 rounded up to 2");
  assert.equal(result.score, 1);
});

/* ------------------------------ per_column beside them ------------------------------ */

const twoColumns = (extra = {}) => ({
  max_marks: 2,
  columns: ["A", "B"],
  rows: [
    { text: "r1", correct: [0] },
    { text: "r2", correct: [1] },
  ],
  ...extra,
});

test("per_column: a column counts only when every cell in it matches", () => {
  const right = gradeTickTable(table(twoColumns({ scoringMode: "per_column" })), { 0: [0], 1: [1] });
  assert.equal(right.scoringMode, "per_column");
  assert.equal(right.model, "legacy");
  assert.equal(right.correctColumns, 2);
  assert.equal(right.totalColumns, 2);
  assert.equal(right.score, 2);
  assert.equal(right.isCorrect, true);

  const one = gradeTickTable(table(twoColumns({ scoringMode: "per_column" })), { 0: [0], 1: [] });
  assert.equal(one.correctColumns, 1, "column A matches in both rows, column B does not");
  assert.equal(one.score, 1);

  const none = gradeTickTable(table(twoColumns({ scoringMode: "per_column" })), { 0: [0], 1: [0] });
  assert.equal(none.correctColumns, 0, "a wrong cell anywhere in the column loses the column");
  assert.equal(none.score, 0);
});

test("per_column uses the ladder when the scheme states one", () => {
  const question = table(
    twoColumns({
      scoringMode: "per_column",
      thresholds: [
        { min: 2, marks: 2 },
        { min: 1, marks: 1 },
      ],
    })
  );
  const both = gradeTickTable(question, { 0: [0], 1: [1] });
  assert.equal(both.model, "thresholds");
  assert.equal(both.credited, 2);
  assert.equal(both.score, 2);

  const oneColumn = gradeTickTable(question, { 0: [0], 1: [] });
  assert.equal(oneColumn.credited, 1);
  assert.equal(oneColumn.score, 1, "one column on the ladder");
});

test("per_column ignores tolerance, which is about individual ticks", () => {
  const question = table(
    twoColumns({ scoringMode: "per_column", tolerance: 5, deductWrongTicks: false })
  );
  const result = gradeTickTable(question, { 0: [0], 1: [0] });
  assert.equal(result.scoringMode, "per_column");
  assert.equal(result.correctColumns, 0, "tolerance does not make a wrong column right");
  assert.equal(result.score, 0);
});

test("per_column floors instead of rounding up", () => {
  // three columns, two marks: two of three right is 1.33, not 1.5, but one of three is 0.66
  const question = table({
    max_marks: 2,
    columns: ["A", "B", "C"],
    scoringMode: "per_column",
    rows: [
      { text: "r1", correct: [0, 1, 2] },
      { text: "r2", correct: [0, 1, 2] },
    ],
  });
  const oneOfThree = gradeTickTable(question, { 0: [0], 1: [0] });
  assert.equal(oneOfThree.correctColumns, 1);
  assert.equal(Math.min(2, Math.round((1 / 3) * 2)), 1, "old scaling would have said 1");
  assert.equal(oneOfThree.score, 0, "now the mark has to be earned: floor(0.66) is 0");

  const twoOfThree = gradeTickTable(question, { 0: [0, 1], 1: [0, 1] });
  assert.equal(twoOfThree.correctColumns, 2);
  assert.equal(twoOfThree.score, 1, "floor(1.33) is 1");
});

test("a tick table with none of the options scores exactly as it did today", () => {
  const question = table({ max_marks: 2, rows: fourRows });
  const result = gradeTickTable(question, { 0: [0], 1: [0] });
  assert.equal(result.scoringMode, "net_ticks");
  assert.equal(result.model, "legacy");
  assert.equal(result.score, 1, "two of four target ticks, two marks: exactly 1 either way");
  const unknown = gradeTickTable(table({ max_marks: 2, rows: fourRows, scoringMode: "nonsense" }), {
    0: [0],
    1: [0],
  });
  assert.equal(unknown.scoringMode, "net_ticks", "an unknown mode still falls back");
  assert.equal(unknown.score, result.score);
});
