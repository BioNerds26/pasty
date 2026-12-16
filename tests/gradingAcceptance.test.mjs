// tests/gradingAcceptance.test.mjs
// node --test tests/gradingAcceptance.test.mjs
//
// The cases the acceptance audit found where a genuinely correct answer was marked wrong or a
// wrong one was marked right, one block per cause. Each test says what the grader used to do.

import test from "node:test";
import assert from "node:assert/strict";

import { gradeNumericAnswer, parseNumericInput } from "../src/lib/numericAnswer.js";
import { gradeCompleteTable, isCellAnswerCorrect } from "../src/lib/completeTable.js";
import { gradeMatching } from "../src/lib/matching.js";
import { gradeTickTable } from "../src/lib/tickTable.js";
import { markSchemePlan, scoreTickedPoints } from "../src/lib/markScheme.js";

/* ------------------------------ numeric: the comma ------------------------------ */

test("a comma decimal separator is read as a decimal, not stripped", () => {
  assert.equal(parseNumericInput("2,5"), 2.5, "used to be 25");
  assert.equal(parseNumericInput("1150,0"), 1150, "used to be 11500");
  assert.equal(parseNumericInput("0,5"), 0.5);
  assert.equal(parseNumericInput("0,150"), 0.15, "a leading zero is never a thousands group");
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

test("matching credits every correct link", () => {
  const result = gradeMatching(matchingRow(), fourRightOneWrong);
  assert.equal(result.score, 4, "four links right is four marks; the wrong link earns nothing and cancels nothing");
  assert.equal(result.isCorrect, false, "still not full marks, the wrong link is still wrong");
});

test("a right box linked twice is not credited twice and cancels nothing", () => {
  const question = {
    max_marks: 4,
    options: { left: ["a", "b", "c", "d"], right: ["A", "B", "C", "D", "E"], correct: { 0: 0, 1: 4, 2: 2, 3: 3 } },
  };
  assert.equal(gradeMatching(question, [[0, 0], [1, 0], [2, 2], [3, 3]]).score, 3, "was 2");
});

test("a fully correct answer is full marks and no more", () => {
  const row = matchingRow();
  const result = gradeMatching(row, [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]]);
  assert.equal(result.score, 5);
  assert.equal(result.isCorrect, true);
  assert.equal(result.falsePositives, 0);
});


/* ------------------- complete_table: one answer earns once ------------------- */

function enzymeRow(extra = {}) {
  const accepted = ["amylase", "carbohydrase", "trypsin", "protease", "lipase"];
  return {
    max_marks: 2,
    options: {
      columns: ["enzyme"],
      rows: [
        { id: "row_0", cells: [{ id: "c0", kind: "short", accepted }] },
        { id: "row_1", cells: [{ id: "c1", kind: "short", accepted }] },
      ],
      distinctCells: ["c0", "c1"],
      ...extra,
    },
  };
}

test("the same group named in both rows earns once, not twice", () => {
  const question = {
    max_marks: 2,
    options: {
      columns: ["group", "feature"],
      rows: [
        { id: "row_0", cells: [{ id: "c0", kind: "short", accepted: ["arachnids"] }, { id: "c1", kind: "short", accepted: ["8 legs"] }] },
        { id: "row_1", cells: [{ id: "c2", kind: "short", accepted: ["arachnids"] }, { id: "c3", kind: "short", accepted: ["8 legs"] }] },
      ],
      distinctCells: ["c0", "c2"],
    },
  };
  assert.equal(gradeCompleteTable(question, { c0: "arachnids", c1: "8 legs", c2: "arachnids", c3: "8 legs" }).score, 1, "was 2");
});

test("singular in one row and plural in the other is one answer", () => {
  const question = {
    max_marks: 2,
    options: {
      columns: ["group"],
      rows: [
        { id: "row_0", cells: [{ id: "c0", kind: "short", accepted: ["arachnids"] }] },
        { id: "row_1", cells: [{ id: "c1", kind: "short", accepted: ["arachnids"] }] },
      ],
      distinctCells: ["c0", "c1"],
    },
  };
  assert.equal(gradeCompleteTable(question, { c0: "arachnid", c1: "arachnids" }).score, 1, "was 2");
});

test("two spellings of one enzyme earn once when the row declares them aliases", () => {
  const question = enzymeRow({ distinctAliases: { amylase: "carbohydrase", carbohydrase: "carbohydrase" } });
  assert.equal(gradeCompleteTable(question, { c0: "amylase", c1: "carbohydrase" }).score, 1, "was 2");
  assert.equal(gradeCompleteTable(question, { c0: "amylase", c1: "protease" }).score, 2, "two different enzymes still earn twice");
});

test("without aliases two different spellings are still two answers", () => {
  assert.equal(gradeCompleteTable(enzymeRow(), { c0: "amylase", c1: "carbohydrase" }).score, 2);
});

// One mark per row: every cell is in its own group, which is the shape a real one-mark-per-row
// table has, and the shape where distinctCells used to be skipped without a word.
function groupedEnzymeRow() {
  const accepted = ["amylase", "carbohydrase", "trypsin", "protease", "lipase"];
  return {
    max_marks: 2,
    options: {
      columns: ["enzyme"],
      rows: [
        { id: "row_0", cells: [{ id: "c0", kind: "short", accepted }] },
        { id: "row_1", cells: [{ id: "c1", kind: "short", accepted }] },
      ],
      groups: [
        { id: "g0", cells: ["c0"], marks: 1 },
        { id: "g1", cells: ["c1"], marks: 1 },
      ],
      distinctCells: ["c0", "c1"],
      distinctAliases: { amylase: "carbohydrase", carbohydrase: "carbohydrase", trypsin: "protease", protease: "protease" },
    },
  };
}

test("a repeat inside a one-mark-per-row group table costs the repeat", () => {
  const question = groupedEnzymeRow();
  const same = gradeCompleteTable(question, { c0: "amylase", c1: "amylase" });
  assert.equal(same.score, 1, "was 2: a distinct cell inside a group was skipped, so the repeat earned twice");
  assert.deepEqual(same.duplicateCells, ["c1"]);
  assert.equal(same.isCorrect, false);
  assert.equal(gradeCompleteTable(question, { c0: "amylase", c1: "carbohydrase" }).score, 1, "aliases are one answer");
  const diff = gradeCompleteTable(question, { c0: "amylase", c1: "lipase" });
  assert.equal(diff.score, 2, "two different enzymes still earn twice");
  assert.equal(diff.isCorrect, true);
});

test("a repeat in distinctCellsOnly costs the cell, not the row", () => {
  const accepted = ["arachnids", "arachnid", "crustaceans", "crustacean", "myriapods"];
  const features = ["8 legs", "four pairs of legs", "2 pairs of antennae", "many pairs of legs"];
  const question = {
    max_marks: 4,
    options: {
      columns: ["group", "feature"],
      rows: [
        { id: "row_0", cells: [{ id: "n0", kind: "short", accepted }, { id: "f0", kind: "short", accepted: features }] },
        { id: "row_1", cells: [{ id: "n1", kind: "short", accepted }, { id: "f1", kind: "short", accepted: features }] },
      ],
      distinctCells: ["n0", "n1"],
      distinctCellsOnly: ["f0", "f1"],
    },
  };
  const good = { n0: "arachnids", f0: "8 legs", n1: "crustaceans", f1: "2 pairs of antennae" };
  assert.equal(gradeCompleteTable(question, good).score, 4, "two groups and two matching features");
  const sameFeature = { n0: "arachnids", f0: "8 legs", n1: "crustaceans", f1: "8 legs" };
  assert.equal(gradeCompleteTable(question, sameFeature).score, 3, "the feature repeats and costs one mark, not the row");
  const sameGroup = { n0: "arachnids", f0: "8 legs", n1: "arachnids", f1: "2 pairs of antennae" };
  assert.equal(gradeCompleteTable(question, sameGroup).score, 2, "the group repeats and still costs the whole row");
});

test("a ladder scheme marks the whole key, not each point", () => {
  // Nine points, four marks, and the scheme's own rungs: 7 correct = 4, 5 or 6 = 3, 3 or 4 = 2,
  // 1 or 2 = 1. Paying per point gives two correct two marks where the paper gives one.
  const points = [
    "first skull: A", "second skull: B", "third skull: C", "fourth skull: D", "fifth skull: E",
    "sixth skull: F", "seventh skull: G", "eighth skull: H", "ninth skull: I",
  ];
  const row = { max_marks: 4, mark_scheme_points: ["[[ladder 7=4 5=3 3=2 1=1]]", ...points] };
  const tick = (n) => Array.from({ length: n }, (_, i) => i);
  assert.equal(markSchemePlan(row).points.length, 9, "the ladder marker is not a point");
  assert.equal(scoreTickedPoints(row, tick(2)).score, 1, "two correct is one mark");
  assert.equal(scoreTickedPoints(row, tick(4)).score, 2, "four correct is two marks");
  assert.equal(scoreTickedPoints(row, tick(6)).score, 3, "six correct is three marks");
  assert.equal(scoreTickedPoints(row, tick(7)).score, 4, "seven correct is four marks");
  assert.equal(scoreTickedPoints(row, tick(9)).score, 4, "nine correct does not exceed the marks");
  const byField = {
    ...row,
    mark_scheme_points: points,
    mark_scheme_thresholds: [{ min: 7, marks: 4 }, { min: 5, marks: 3 }, { min: 3, marks: 2 }, { min: 1, marks: 1 }],
  };
  assert.equal(scoreTickedPoints(byField, tick(2)).score, 1, "the same rungs set as a field on the row");
});

test("a scheme shape the grader does not know pays nothing and says so", () => {
  const row = { max_marks: 3, mark_scheme_type: "matrix", mark_scheme_points: ["a", "b", "c", "d"] };
  const result = scoreTickedPoints(row, [0, 1, 2]);
  assert.equal(result.score, 0, "an unknown shape must not quietly pay one mark per point");
  assert.ok(result.problems.some((p) => p.includes("matrix")), "and it must say which shape it could not read");
  const ladderNoRungs = { max_marks: 4, mark_scheme_type: "ladder", mark_scheme_points: ["a", "b", "c"] };
  assert.equal(scoreTickedPoints(ladderNoRungs, [0, 1]).score, 0, "a ladder with no rungs pays nothing");
});

test("a routing line in a printed key is not a student answer", () => {
  // 0610/41 October/November 2022 1(b)(i): seven letter pairs and one routing step, "Go to 5",
  // printed with an empty letter cell. If it is a point, six answers plus the routing line counts
  // seven and the ladder pays four marks where the paper gives three.
  const answers = ["Orcinus orca: E", "Myrmecophaga tridactyla: F", "Cervus elephus: G", "Macropus rufus: B", "Equus ferus: A", "Lemur catta: C", "Pteropus niger: D"];
  const ladder = "[[ladder 7=4 5=3 3=2 1=1]]";
  const row = { max_marks: 4, mark_scheme_type: "ladder", mark_scheme_points: [ladder, ...answers.slice(0, 3), "[[note]] Go to 5", ...answers.slice(3)] };
  assert.equal(markSchemePlan(row).points.length, 7, "the routing line is not a point");
  assert.deepEqual(markSchemePlan(row).notes, ["Go to 5"], "and it is kept for reference");
  assert.equal(scoreTickedPoints(row, [0, 1, 2, 3, 4, 5]).score, 3, "six answers is three marks");
  assert.equal(scoreTickedPoints(row, [0, 1, 2, 3, 4, 5, 6]).score, 4, "seven answers is four marks");
});

test("anything a student does not write is consumed before it becomes a score", () => {
  // The invariant behind the group headers, the ladder, the note and the AVP marker: only a plain
  // line is a point. A marker the grader does not know is reported, never paid.
  const row = { max_marks: 2, mark_scheme_points: ["a", "b", "[[foo]] something new", "c"] };
  const plan = markSchemePlan(row);
  assert.deepEqual(plan.points.map((p) => p.text), ["a", "b", "c"], "the unknown marker is not a point");
  assert.ok(plan.problems.some((p) => p.includes("[[foo]]")), "and it is reported by name");
});

/* ------------------- tick_table: a column nobody ticks is not a mark ------------------- */

test("a column no row is expected to tick cannot be a mark", () => {
  const question = {
    max_marks: 3,
    options: {
      columns: ["a", "b", "neither"],
      rows: [
        { id: "r0", correct: [1], text: "one" },
        { id: "r1", correct: [0, 1], text: "two" },
        { id: "r2", correct: [0, 1], text: "three" },
      ],
      scoringMode: "per_column",
    },
  };
  const selection = { 0: [1], 1: [0, 1], 2: [0, 1] };
  const result = gradeTickTable(question, selection);
  assert.equal(result.totalColumns, 2, "the third column is not a marking column");
  assert.equal(result.score, 3);
});
