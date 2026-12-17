// tests/completeTableBands.test.mjs
// node --test tests/completeTableBands.test.mjs
//
// Three published complete_table rows print a banded scheme that linear scaling cannot express, so
// a row may now declare its own band table in options.thresholds. These tests prove two things:
//   1. a row that declares no band table scores exactly as it did before this change;
//   2. each of the three real rows matches its printed scheme at every possible number of correct
//      cells, not just at the ends.

import test from "node:test";
import assert from "node:assert/strict";

import { gradeCompleteTable } from "../src/lib/completeTable.js";
import { normalizeThresholds, thresholdMarks, thresholdProblem } from "../src/lib/scoreThresholds.js";

// A one-mark-per-cell table of n rows, with an optional declared band table.
function table(n, { maxMarks, thresholds } = {}) {
  return {
    format: "complete_table",
    max_marks: maxMarks,
    options: {
      columns: ["organism", "letter"],
      rows: Array.from({ length: n }, (_, i) => ({
        id: `row_${i}`,
        cells: [
          { id: `r${i}_c0`, kind: "given", text: `organism ${i}` },
          { id: `r${i}_c1`, kind: "short", marks: 1, accepted: [`L${i}`] },
        ],
      })),
      ...(thresholds ? { thresholds } : {}),
    },
  };
}

const answersWith = (n, correct) =>
  Object.fromEntries(
    Array.from({ length: n }, (_, i) => [`r${i}_c1`, i < correct ? `L${i}` : "wrong"])
  );

const scoresAtEveryCount = (question, n) =>
  Array.from({ length: n + 1 }, (_, k) => gradeCompleteTable(question, answersWith(n, k)).score);

/* --------------------------------- 1. no bands: unchanged --------------------------------- */

test("a row with no band table scores exactly as it did before", () => {
  // six cells, five marks, the proportional rule with a floor
  assert.deepEqual(scoresAtEveryCount(table(6, { maxMarks: 5 }), 6), [0, 0, 1, 2, 3, 4, 5]);
  // four cells, three marks
  assert.deepEqual(scoresAtEveryCount(table(4, { maxMarks: 3 }), 4), [0, 0, 1, 2, 3]);
  // three cells, two marks: the half mark floors down, it never rounds up
  assert.deepEqual(scoresAtEveryCount(table(3, { maxMarks: 2 }), 3), [0, 0, 1, 2]);
});

test("full marks still means every cell right, with or without bands", () => {
  const banded = table(6, {
    maxMarks: 5,
    thresholds: [
      { min: 6, marks: 5 },
      { min: 4, marks: 4 },
      { min: 3, marks: 3 },
      { min: 2, marks: 2 },
      { min: 1, marks: 1 },
    ],
  });
  assert.equal(gradeCompleteTable(banded, answersWith(6, 6)).isCorrect, true);
  assert.equal(gradeCompleteTable(banded, answersWith(6, 5)).isCorrect, false);
  assert.equal(gradeCompleteTable(banded, answersWith(6, 5)).score, 4);
});

/* ------------------------------ 2. the three printed schemes ------------------------------ */

// 0610_w22_31_q1_aii: six blanks, max 5, "6 correct = 5, 4 or 5 = 4, 3 = 3, 2 = 2, 1 = 1"
test("0610_w22_31_q1_aii matches its printed scheme at every count", () => {
  const row = table(6, {
    maxMarks: 5,
    thresholds: [
      { min: 6, marks: 5 },
      { min: 4, marks: 4 },
      { min: 3, marks: 3 },
      { min: 2, marks: 2 },
      { min: 1, marks: 1 },
    ],
  });
  assert.deepEqual(scoresAtEveryCount(row, 6), [0, 1, 2, 3, 4, 4, 5]);
});

// 0610_s17_31_q7a: six rows, max 5, "1 correct = 1, 2 = 2, 3 = 3, 4 or 5 = 4, 6 = 5"
test("0610_s17_31_q7a matches its printed scheme at every count", () => {
  const row = table(6, {
    maxMarks: 5,
    thresholds: [
      { min: 6, marks: 5 },
      { min: 4, marks: 4 },
      { min: 3, marks: 3 },
      { min: 2, marks: 2 },
      { min: 1, marks: 1 },
    ],
  });
  assert.deepEqual(scoresAtEveryCount(row, 6), [0, 1, 2, 3, 4, 4, 5]);
});

// 0610_s17_33_q1bi: four rows, max 3, "all 4 correct = 3, 2 or 3 = 2, 1 = 1"
test("0610_s17_33_q1bi matches its printed scheme at every count", () => {
  const row = table(4, {
    maxMarks: 3,
    thresholds: [
      { min: 4, marks: 3 },
      { min: 2, marks: 2 },
      { min: 1, marks: 1 },
    ],
  });
  assert.deepEqual(scoresAtEveryCount(row, 4), [0, 1, 2, 2, 3]);
});

test("a band table never pays more than the question is worth", () => {
  const row = table(4, {
    maxMarks: 2,
    thresholds: [
      { min: 4, marks: 3 },
      { min: 1, marks: 1 },
    ],
  });
  assert.deepEqual(scoresAtEveryCount(row, 4), [0, 1, 1, 1, 2]);
});

/* ---------------------------------- 3. the band table itself ---------------------------------- */

test("bands are sorted, and anything unusable is dropped rather than trusted", () => {
  assert.deepEqual(
    normalizeThresholds([
      { min: 1, marks: 1 },
      { min: 6, marks: 5 },
      { min: "x", marks: 2 },
      { min: 0, marks: 9 },
      { min: 4, marks: -1 },
    ]),
    [
      { min: 6, marks: 5 },
      { min: 1, marks: 1 },
    ]
  );
  assert.deepEqual(normalizeThresholds("nope"), []);
});

test("the count reaches the highest band it qualifies for, and nothing below the lowest", () => {
  const bands = [
    { min: 6, marks: 5 },
    { min: 4, marks: 4 },
    { min: 1, marks: 1 },
  ];
  assert.equal(thresholdMarks(bands, 0), 0);
  assert.equal(thresholdMarks(bands, 1), 1);
  assert.equal(thresholdMarks(bands, 3), 1);
  assert.equal(thresholdMarks(bands, 4), 4);
  assert.equal(thresholdMarks(bands, 5), 4);
  assert.equal(thresholdMarks(bands, 6), 5);
  assert.equal(thresholdMarks(bands, 9), 5, "a count above the top band takes the top band");
});

test("a band table that could never pay full marks is refused with a reason", () => {
  assert.match(
    thresholdProblem([{ min: 6, marks: 4 }], { maxMarks: 5, markedCells: 6 }),
    /top band pays 4 marks but max marks is 5/
  );
  assert.match(
    thresholdProblem([{ min: 7, marks: 5 }], { maxMarks: 5, markedCells: 6 }),
    /needs 7 correct cells but the table only has 6/
  );
  assert.match(
    thresholdProblem([{ min: 3, marks: 2 }, { min: 3, marks: 3 }], { maxMarks: 3, markedCells: 6 }),
    /Two bands both start at 3/
  );
  assert.match(thresholdProblem([], { maxMarks: 5 }), /must be a list of bands/);
  assert.match(thresholdProblem([{ min: 0, marks: 1 }], { maxMarks: 5 }), /min/);
  assert.equal(thresholdProblem(undefined, { maxMarks: 5 }), "", "no bands is not a problem");
  assert.equal(
    thresholdProblem([{ min: 6, marks: 5 }, { min: 4, marks: 4 }], { maxMarks: 5, markedCells: 6 }),
    ""
  );
});
