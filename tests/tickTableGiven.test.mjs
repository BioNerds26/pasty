// tests/tickTableGiven.test.mjs
//
// A box the paper prints already ticked. It is not the student's to place, so it must not be
// drawn as theirs, must not be markable, and must not appear in the reveal as part of the answer.

import test from "node:test";
import assert from "node:assert/strict";

import {
  countGivenTicks,
  gradeTickTable,
  normalizeTickTableOptions,
} from "../src/lib/tickTable.js";
import { tableMarkScheme } from "../src/lib/tableMarkScheme.js";

const question = {
  format: "tick_table",
  max_marks: 2,
  options: {
    columns: ["fish", "amphibians", "reptile"],
    statementHeader: "feature",
    scoringMode: "per_row",
    rows: [
      { text: "have scales", correct: [2], given: [0] },
      { text: "lay eggs", correct: [1, 2], given: [0] },
      { text: "have feathers", correct: [2] },
    ],
  },
};

test("given columns are parsed, de-duplicated and sorted", () => {
  const { rows } = normalizeTickTableOptions(question.options);
  assert.deepEqual(rows[0].given, [0]);
  assert.deepEqual(rows[1].given, [0]);
  assert.deepEqual(rows[2].given, [], "a row with no given cells is empty, not undefined");
});

test("a given column outside the table is dropped rather than drawn", () => {
  const { rows } = normalizeTickTableOptions({
    columns: ["a", "b"],
    rows: [{ text: "x", correct: [1], given: [0, 7, "nope"] }],
  });
  assert.deepEqual(rows[0].given, [0]);
});

test("a given box cannot score, even in an answer saved before it existed", () => {
  // row 0 ticked correctly, plus the given box, which used to be a false positive
  const graded = gradeTickTable(question, { 0: [0, 2], 1: [0, 1, 2], 2: [2] });
  assert.equal(graded.falsePositives, 0, "the given box is not the student's mistake");
  assert.equal(graded.isCorrect, true);
});

test("the counter knows how many boxes the paper gave away", () => {
  assert.equal(countGivenTicks(question.options), 2);
  assert.equal(countGivenTicks({ columns: ["a"], rows: [{ text: "x", correct: [0] }] }), 0);
});

test("the reveal does not print a given column as part of the answer", () => {
  const scheme = tableMarkScheme(question);
  const line = scheme.lines.find((l) => l.label === "have scales");
  assert.deepEqual(line.accepted, ["reptile"]);
});
