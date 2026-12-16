// tests/gradingFixes.test.mjs
// node --test tests/gradingFixes.test.mjs
//
// Three grading fixes, each opt-in or a one-way correction:
//   1. partial credit never rounds up (complete_table, matching, tick_table both modes)
//   2. tick_table gains scoringMode "per_column": a column counts only when every cell in it matches
//   3. complete_table gains options.distinctCells: named cells must hold different answers
// Every test states the number the old code produced, so the change is visible in the output.

import test from "node:test";
import assert from "node:assert/strict";

import { gradeCompleteTable } from "../src/lib/completeTable.js";
import { gradeMatching } from "../src/lib/matching.js";
import { gradeTickTable } from "../src/lib/tickTable.js";

/* ------------------------------ 1. no rounding up ------------------------------ */

test("complete_table: three of four cells right, two marks, scores 1 and not 2", () => {
  const question = {
    max_marks: 2,
    options: {
      columns: ["answer"],
      rows: [
        { cells: [{ kind: "short", accepted: ["a"] }] },
        { cells: [{ kind: "short", accepted: ["b"] }] },
        { cells: [{ kind: "short", accepted: ["c"] }] },
        { cells: [{ kind: "short", accepted: ["d"] }] },
      ],
    },
  };
  const answers = { r0_c0: "a", r1_c0: "b", r2_c0: "c" };
  const result = gradeCompleteTable(question, answers);

  const oldScore = Math.min(2, Math.round((3 / 4) * 2));
  assert.equal(oldScore, 2, "the old formula rounded 1.5 up to 2, full marks with one blank");
  assert.equal(result.score, 1, "now a mark is only awarded when it has been earned");
  assert.equal(result.isCorrect, false);
});

test("complete_table: a fully right table still scores full marks", () => {
  const question = {
    max_marks: 2,
    options: {
      columns: ["answer"],
      rows: [
        { cells: [{ kind: "short", accepted: ["a"] }] },
        { cells: [{ kind: "short", accepted: ["b"] }] },
        { cells: [{ kind: "short", accepted: ["c"] }] },
        { cells: [{ kind: "short", accepted: ["d"] }] },
      ],
    },
  };
  const result = gradeCompleteTable(question, { r0_c0: "a", r1_c0: "b", r2_c0: "c", r3_c0: "d" });
  assert.equal(result.score, 2);
  assert.equal(result.isCorrect, true);
});

test("matching: three of four pairs right, two marks, scores 1 and not 2", () => {
  const question = {
    max_marks: 2,
    options: {
      left: ["L1", "L2", "L3", "L4"],
      right: ["R1", "R2", "R3", "R4"],
      correct: { 0: 0, 1: 1, 2: 2, 3: 3 },
    },
  };
  const result = gradeMatching(question, [
    [0, 0],
    [1, 1],
    [2, 2],
  ]);
  assert.equal(Math.min(2, Math.round((3 / 4) * 2)), 2, "old: 1.5 rounded up to 2");
  assert.equal(result.score, 1);
  assert.equal(result.isCorrect, false);
});

test("tick_table per_row: three of four rows right, two marks, scores 1 and not 2", () => {
  const question = {
    max_marks: 2,
    options: {
      columns: ["Tick"],
      scoringMode: "per_row",
      rows: [
        { text: "r1", correct: [0] },
        { text: "r2", correct: [0] },
        { text: "r3", correct: [0] },
        { text: "r4", correct: [0] },
      ],
    },
  };
  const selection = { 0: [0], 1: [0], 2: [0], 3: [] };
  const result = gradeTickTable(question, selection);
  assert.equal(Math.min(2, Math.round((3 / 4) * 2)), 2, "old: 1.5 rounded up to 2");
  assert.equal(result.score, 1);
  assert.equal(result.isCorrect, false);
});

test("tick_table net_ticks: three of four target ticks, two marks, scores 1 and not 2", () => {
  const question = {
    max_marks: 2,
    options: {
      columns: ["Tick"],
      rows: [
        { text: "r1", correct: [0] },
        { text: "r2", correct: [0] },
        { text: "r3", correct: [0] },
        { text: "r4", correct: [0] },
      ],
    },
  };
  const result = gradeTickTable(question, { 0: [0], 1: [0], 2: [0] });
  assert.equal(result.scoringMode, "net_ticks", "a row with no scoringMode is still net_ticks");
  assert.equal(Math.min(2, Math.round((3 / 4) * 2)), 2, "old: 1.5 rounded up to 2");
  assert.equal(result.score, 1);
});

/* ------------------------------ 2. per_column ------------------------------ */

// Two columns, two rows. Row 1 expects column A ticked, row 2 expects column B ticked.
const columnTable = (scoringMode) => ({
  max_marks: 2,
  options: {
    columns: ["A", "B"],
    ...(scoringMode ? { scoringMode } : {}),
    rows: [
      { text: "r1", correct: [0] },
      { text: "r2", correct: [1] },
    ],
  },
});

const RIGHT_COLUMNS = { 0: [0], 1: [1] };

test("per_column: a whole column right earns a column's mark", () => {
  const all = gradeTickTable(columnTable("per_column"), RIGHT_COLUMNS);
  assert.equal(all.scoringMode, "per_column");
  assert.equal(all.correctColumns, 2);
  assert.equal(all.totalColumns, 2);
  assert.equal(all.score, 2);
  assert.equal(all.isCorrect, true);

  // column A right in both rows, column B wrong in both rows
  const one = gradeTickTable(columnTable("per_column"), { 0: [0], 1: [] });
  assert.equal(one.correctColumns, 1, "column A matches in both rows, column B does not");
  assert.equal(one.score, 1);
  assert.equal(one.isCorrect, false);
});

test("per_column: one wrong cell in a column loses that whole column", () => {
  const result = gradeTickTable(columnTable("per_column"), { 0: [0], 1: [0] });
  assert.equal(result.correctColumns, 0, "a column counts only when every cell in it matches");
  assert.equal(result.score, 0);
  assert.equal(result.isCorrect, false);
});

test("per_column: an empty column that should be empty counts as right", () => {
  const result = gradeTickTable(columnTable("per_column"), { 0: [0], 1: [] });
  assert.equal(result.correctColumns, 1, "column B is empty in the paper and empty in the answer");
});

test("per_column is opt-in: a row without it scores exactly as before", () => {
  // row 1 has both boxes ticked (one of them extra), row 2 has nothing ticked
  const selection = { 0: [0, 1], 1: [] };
  const before = gradeTickTable(columnTable(), selection);
  assert.equal(before.scoringMode, "net_ticks", "no scoringMode still means net_ticks");
  assert.equal(before.score, 0, "one target tick hit and one extra tick cancel out, as before");

  const byColumn = gradeTickTable(columnTable("per_column"), selection);
  assert.equal(byColumn.score, 1, "column A matches in both rows, so it counts on its own");

  const unknown = gradeTickTable(columnTable("nonsense"), selection);
  assert.equal(unknown.scoringMode, "net_ticks", "an unknown mode falls back, never guesses");
  assert.equal(unknown.score, before.score);
});

/* ------------------------------ 3. distinct cells ------------------------------ */

const twoAnswerTable = (extra = {}) => ({
  max_marks: 2,
  options: {
    columns: ["answer"],
    rows: [
      { cells: [{ kind: "short", accepted: ["fish", "amphibian", "reptile"] }] },
      { cells: [{ kind: "short", accepted: ["fish", "amphibian", "reptile"] }] },
    ],
    ...extra,
  },
});

test("distinct cells: the same answer twice earns once", () => {
  const question = twoAnswerTable({ distinctCells: ["r0_c0", "r1_c0"] });
  const result = gradeCompleteTable(question, { r0_c0: "fish", r1_c0: "fish" });
  assert.equal(result.score, 1, "the second fish is not a second mark");
  assert.deepEqual(result.duplicateCells, ["r1_c0"]);
  assert.equal(result.cellResults.r1_c0.isCorrect, true, "the answer is right, it just earns nothing");
  assert.equal(result.cellResults.r1_c0.duplicate, true);
  assert.equal(result.isCorrect, false, "two different answers were asked for");
});

test("distinct cells: two different answers earn both marks", () => {
  const question = twoAnswerTable({ distinctCells: ["r0_c0", "r1_c0"] });
  const result = gradeCompleteTable(question, { r0_c0: "fish", r1_c0: "amphibian" });
  assert.equal(result.score, 2);
  assert.deepEqual(result.duplicateCells, []);
  assert.equal(result.isCorrect, true);
});

test("distinct cells: case and spacing do not make an answer different", () => {
  const question = twoAnswerTable({ distinctCells: ["r0_c0", "r1_c0"] });
  const result = gradeCompleteTable(question, { r0_c0: "Fish", r1_c0: "  fish " });
  assert.equal(result.score, 1);
  assert.deepEqual(result.duplicateCells, ["r1_c0"]);
});

test("distinct cells: a wrong duplicate costs nothing extra", () => {
  const question = twoAnswerTable({ distinctCells: ["r0_c0", "r1_c0"] });
  const result = gradeCompleteTable(question, { r0_c0: "fish", r1_c0: "bird" });
  assert.equal(result.score, 1, "one right answer earns one mark; bird is simply wrong");
  assert.deepEqual(result.duplicateCells, []);
});

test("distinct cells: a named cell that is not in the table is reported, not awarded", () => {
  const question = twoAnswerTable({ distinctCells: ["r0_c0", "r9_c9"] });
  const seen = [];
  const realError = console.error;
  console.error = (...args) => seen.push(args);
  let result;
  try {
    result = gradeCompleteTable(question, { r0_c0: "fish", r1_c0: "amphibian" });
  } finally {
    console.error = realError;
  }
  assert.equal(result.distinctProblems.length, 1);
  assert.match(result.distinctProblems[0], /r9_c9/);
  assert.equal(seen.length, 1, "the problem is logged, so it can be found");
  assert.equal(result.score, 2, "the rest of the table still scores normally");
});

test("a table using none of the new options scores exactly as it did today", () => {
  const question = twoAnswerTable();
  const right = gradeCompleteTable(question, { r0_c0: "fish", r1_c0: "fish" });
  assert.equal(right.score, 2, "no distinctCells means a repeat still earns, as before");
  assert.equal(right.isCorrect, true);
  assert.deepEqual(right.duplicateCells, []);
  assert.deepEqual(right.distinctProblems, []);

  const half = gradeCompleteTable(question, { r0_c0: "fish" });
  assert.equal(half.score, 1);
  assert.equal(half.isCorrect, false);
});
