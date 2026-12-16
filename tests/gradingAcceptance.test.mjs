// tests/gradingAcceptance.test.mjs
// node --test tests/gradingAcceptance.test.mjs
//
// Three cases the acceptance audit found, where a genuinely correct answer was marked wrong or a
// wrong one was marked right. Each test states what the grader used to do.

import test from "node:test";
import assert from "node:assert/strict";

import { gradeNumericAnswer, parseNumericInput } from "../src/lib/numericAnswer.js";
import { gradeCompleteTable, isCellAnswerCorrect } from "../src/lib/completeTable.js";
import { gradeMatching } from "../src/lib/matching.js";

/* ------------------------------ numeric: the comma ------------------------------ */

test("a comma decimal separator is read as a decimal, not stripped", () => {
  assert.equal(parseNumericInput("2,5"), 2.5, "used to be 25");
  assert.equal(parseNumericInput("1150,0"), 1150, "used to be 11500");
  assert.equal(parseNumericInput("0,5"), 0.5);
  assert.equal(parseNumericInput("-0,25"), -0.25);
});

test("a thousands comma is still a thousands comma", () => {
  assert.equal(parseNumericInput("1,150"), 1150);
  assert.equal(parseNumericInput("1,234,567"), 1234567);
  assert.equal(parseNumericInput("12,500"), 12500);
});

test("both separators: the last one is the decimal", () => {
  assert.equal(parseNumericInput("1,234.5"), 1234.5);
  assert.equal(parseNumericInput("1.234,5"), 1234.5);
});

test("a decimal-comma answer is accepted and a wrong one is still rejected", () => {
  const question = {
    max_marks: 1,
    options: { value: 2.5, unit: "cm3", unitAccepted: ["cm3"], valueMarks: 1, unitMarks: 0 },
  };
  assert.equal(gradeNumericAnswer(question, { value: "2,5", unit: "cm3" }).score, 1, "was 0");
  assert.equal(gradeNumericAnswer(question, { value: "2.5", unit: "cm3" }).score, 1);
  assert.equal(gradeNumericAnswer(question, { value: "0,5", unit: "cm3" }).score, 0);
  assert.equal(gradeNumericAnswer(question, { value: "25", unit: "cm3" }).score, 0);
});

/* ------------------------------ complete_table: item order ------------------------------ */

const cell = (accepted, marks = 1) => ({ kind: "short", accepted, marks });
const table = (cells, max_marks) => ({
  max_marks,
  options: { columns: ["answer"], rows: cells.map((c) => ({ cells: [c] })) },
});

test("a list answer is accepted in any order", () => {
  const c = cell(["carbon, hydrogen, oxygen"]);
  assert.equal(isCellAnswerCorrect(c, "oxygen, hydrogen, carbon"), true, "was false");
  assert.equal(isCellAnswerCorrect(c, "hydrogen and carbon and oxygen"), true);
  assert.equal(isCellAnswerCorrect(c, "carbon, hydrogen, oxygen"), true);
});

test("a list answer with a missing or extra item is still wrong", () => {
  const c = cell(["carbon, hydrogen, oxygen"]);
  assert.equal(isCellAnswerCorrect(c, "carbon, hydrogen"), false, "one item missing");
  assert.equal(isCellAnswerCorrect(c, "carbon, hydrogen, oxygen, nitrogen"), false, "one item too many");
});

test("single words, letters and numbers are not treated as lists", () => {
  const word = cell(["nucleus"]);
  assert.equal(isCellAnswerCorrect(word, "nucleus"), true);
  assert.equal(isCellAnswerCorrect(word, "nucleous"), true, "one spelling slip still tolerated");
  const letter = cell(["M"]);
  assert.equal(isCellAnswerCorrect(letter, "M"), true);
  assert.equal(isCellAnswerCorrect(letter, "N"), false);
  const number = cell(["1150"]);
  assert.equal(isCellAnswerCorrect(number, "1150"), true);
  assert.equal(isCellAnswerCorrect(number, "1050"), false);
});

test("a real row scores two columns in any order", () => {
  const question = {
    max_marks: 2,
    options: {
      columns: ["glucose", "all proteins"],
      rows: [
        {
          cells: [
            cell(["carbon, hydrogen, oxygen"]),
            cell(["carbon, hydrogen, oxygen, nitrogen"]),
          ],
        },
      ],
    },
  };
  const result = gradeCompleteTable(question, {
    r0_c0: "oxygen, hydrogen, carbon",
    r0_c1: "nitrogen, oxygen, hydrogen, carbon",
  });
  assert.equal(result.score, 2, "both columns were 0 before");
  assert.equal(result.isCorrect, true);
});

/* ------------------------------ matching: the deduction ------------------------------ */

const matchingRow = () => ({
  max_marks: 5,
  options: {
    left: ["A", "B", "C", "D", "E"],
    right: ["1", "2", "3", "4", "5", "6"],
    correct: { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4 },
  },
});
const fourRightOneWrong = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 5]];

test("matching still nets off a wrong link by default", () => {
  const result = gradeMatching(matchingRow(), fourRightOneWrong);
  assert.equal(result.score, 3, "four right and one wrong, five marks: 4 - 1 = 3 net");
  assert.equal(result.deductWrongTicks, true);
  assert.equal(result.isCorrect, false);
});

test("a row can keep every correct link instead", () => {
  const row = matchingRow();
  row.options.deductWrongTicks = false;
  const result = gradeMatching(row, fourRightOneWrong);
  assert.equal(result.score, 4, "four links right is four marks, and the wrong one costs nothing");
  assert.equal(result.deductWrongTicks, false);
  assert.equal(result.isCorrect, false, "still not full marks, the wrong link is still wrong");
});

test("turning the deduction off cannot inflate a fully correct answer past the marks", () => {
  const row = matchingRow();
  row.options.deductWrongTicks = false;
  const result = gradeMatching(row, [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]]);
  assert.equal(result.score, 5);
  assert.equal(result.isCorrect, true);
  assert.equal(result.falsePositives, 0);
});
