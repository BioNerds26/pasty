// tests/gradingMerged.test.mjs
// node --test tests/gradingMerged.test.mjs
//
// The merged grading rules: 0-mark cells and linked groups (0009) together with no-rounding,
// per-column tick tables and distinct cells (0011). These tests exist because the merge is the
// risky part: each side changed what "full marks" means, so the combination is pinned here.

import test from "node:test";
import assert from "node:assert/strict";

import { gradeCompleteTable } from "../src/lib/completeTable.js";
import { gradeTickTable } from "../src/lib/tickTable.js";
import { gradeMatching } from "../src/lib/matching.js";

const cell = (accepted, marks) => ({ kind: "short", accepted, marks });
const row = (c) => ({ cells: [c] });
const table = (cells, extra = {}) => ({
  max_marks: extra.max_marks ?? cells.length,
  options: {
    columns: ["answer"],
    rows: cells.map(row),
    ...(extra.options ?? {}),
  },
});

/* ---------- 1. a 0-mark cell earns nothing and cannot block full marks ---------- */

test("merged: a 0-mark cell earns nothing and cannot block full marks", () => {
  const question = table([cell(["liver"], 1), cell(["companion"], 0)], { max_marks: 1 });
  const allRight = gradeCompleteTable(question, { r0_c0: "liver", r1_c0: "companion" });
  assert.equal(allRight.score, 1);
  assert.equal(allRight.isCorrect, true);

  const companionWrong = gradeCompleteTable(question, { r0_c0: "liver", r1_c0: "wrong" });
  assert.equal(companionWrong.score, 1, "the marked cell still earns its mark");
  assert.equal(companionWrong.isCorrect, true, "a 0-mark cell cannot cost a mark it never carried");
  assert.equal(companionWrong.totalMarkedCells, 1);
});

/* ---------- 2. a group earns only when every cell in it is right ---------- */

const groupTable = () =>
  table([cell(["a"], 1), cell(["b"], 1), cell(["c"], 1)], {
    max_marks: 3,
    options: {
      groups: [{ id: "g1", cells: ["r0_c0", "r1_c0"], marks: 2 }],
    },
  });

test("merged: a group earns only when every cell in it is right", () => {
  const full = gradeCompleteTable(groupTable(), { r0_c0: "a", r1_c0: "b", r2_c0: "c" });
  assert.equal(full.groups.g1.earned, 2);
  assert.equal(full.score, 3);
  assert.equal(full.isCorrect, true);

  const half = gradeCompleteTable(groupTable(), { r0_c0: "a", r1_c0: "z", r2_c0: "c" });
  assert.equal(half.groups.g1.earned, 0, "one wrong cell earns nothing for the group");
  assert.equal(half.score, 1, "only the separate cell earns");
  assert.equal(half.isCorrect, false);
});

test("merged: a cell in a group earns nothing on its own", () => {
  const result = gradeCompleteTable(groupTable(), { r0_c0: "a" });
  assert.equal(result.cellResults.r0_c0.isCorrect, true, "the cell is right");
  assert.equal(result.groups.g1.earned, 0, "but its mark belongs to the group");
  assert.equal(result.score, 0);
});

/* ---------- 3. a distinct cell repeated earns once ---------- */

const distinctTable = () =>
  table([cell(["fish", "amphibian", "reptile"], 1), cell(["fish", "amphibian", "reptile"], 1)], {
    max_marks: 2,
    options: { distinctCells: ["r0_c0", "r1_c0"] },
  });

test("merged: a distinct cell repeated earns once and is flagged as a duplicate", () => {
  const result = gradeCompleteTable(distinctTable(), { r0_c0: "fish", r1_c0: "fish" });
  assert.equal(result.score, 1);
  assert.deepEqual(result.duplicateCells, ["r1_c0"]);
  assert.equal(result.cellResults.r1_c0.isCorrect, true, "the answer is right, it just earns nothing");
  assert.equal(result.cellResults.r1_c0.duplicate, true);
  assert.equal(result.isCorrect, false);

  const different = gradeCompleteTable(distinctTable(), { r0_c0: "fish", r1_c0: "amphibian" });
  assert.equal(different.score, 2);
  assert.deepEqual(different.duplicateCells, []);
  assert.equal(different.isCorrect, true);
});

test("merged: a distinct cell inside a group is checked, not skipped", () => {
  // The rule since grading-acceptance-3: a cell inside a group is checked like any other, and a
  // repeat costs that cell's share of the group's marks. It used to be reported as unusable and
  // skipped, which left every one-mark-per-row table unprotected.
  const question = table([cell(["a", "b"], 1), cell(["a", "b"], 1)], {
    max_marks: 2,
    options: {
      groups: [{ id: "g1", cells: ["r0_c0", "r1_c0"], marks: 2 }],
      distinctCells: ["r0_c0", "r1_c0"],
    },
  });
  const clean = gradeCompleteTable(question, { r0_c0: "a", r1_c0: "b" });
  assert.deepEqual(clean.distinctProblems, [], "a grouped cell is checked now, not reported and skipped");
  assert.equal(clean.score, 2, "the group still scores normally");

  const repeated = gradeCompleteTable(question, { r0_c0: "a", r1_c0: "a" });
  assert.equal(repeated.score, 1, "the repeat costs one cell's share of the group, not the whole group");
  assert.deepEqual(repeated.duplicateCells, ["r1_c0"]);
  assert.equal(repeated.isCorrect, false);
});

/* ---------- 4. full marks need all three ---------- */

test("merged: full marks require every marked cell, every group and no duplicates", () => {
  const question = table(
    [cell(["a"], 1), cell(["fish", "amphibian"], 1), cell(["fish", "amphibian"], 1), cell(["x"], 1)],
    {
      max_marks: 4,
      options: {
        groups: [{ id: "g1", cells: ["r3_c0"], marks: 1 }],
        distinctCells: ["r1_c0", "r2_c0"],
      },
    }
  );
  const all = gradeCompleteTable(question, {
    r0_c0: "a",
    r1_c0: "fish",
    r2_c0: "amphibian",
    r3_c0: "x",
  });
  assert.equal(all.isCorrect, true, "everything right");

  const duplicate = gradeCompleteTable(question, {
    r0_c0: "a",
    r1_c0: "fish",
    r2_c0: "fish",
    r3_c0: "x",
  });
  assert.equal(duplicate.isCorrect, false, "a duplicate blocks full marks");

  const groupWrong = gradeCompleteTable(question, {
    r0_c0: "a",
    r1_c0: "fish",
    r2_c0: "amphibian",
    r3_c0: "z",
  });
  assert.equal(groupWrong.isCorrect, false, "a wrong group blocks full marks");

  const markedCellWrong = gradeCompleteTable(question, {
    r0_c0: "z",
    r1_c0: "fish",
    r2_c0: "amphibian",
    r3_c0: "x",
  });
  assert.equal(markedCellWrong.isCorrect, false, "a wrong marked cell blocks full marks");
});

/* ---------- 5. a row with none of the options scores as before, apart from the floor ---------- */

test("merged: a plain row scores as it did, apart from the floor", () => {
  const question = table(
    [cell(["a"], 1), cell(["b"], 1), cell(["c"], 1), cell(["d"], 1)],
    { max_marks: 2 }
  );
  const scores = [
    ["a", "b", "c", "d"].map((v, i) => [`r${i}_c0`, v]).reduce((o, [k, v]) => ({ ...o, [k]: v }), {}),
  ];
  const all = gradeCompleteTable(question, scores[0]);
  assert.equal(all.score, 2);
  assert.equal(all.isCorrect, true);

  const three = gradeCompleteTable(question, { r0_c0: "a", r1_c0: "b", r2_c0: "c" });
  assert.equal(three.score, 1, "was 2 by rounding 1.5 up");

  const one = gradeCompleteTable(question, { r0_c0: "a" });
  assert.equal(one.score, 0, "was 1 by rounding 0.5 up");

  const two = gradeCompleteTable(question, { r0_c0: "a", r1_c0: "b" });
  assert.equal(two.score, 1, "2/4 of 2 marks is exactly 1 either way");

  const none = gradeCompleteTable(question, {});
  assert.equal(none.score, 0);
  assert.deepEqual(none.duplicateCells, []);
  assert.deepEqual(none.groupErrors, []);
});

/* ---------- 6. the floor comes last ---------- */

// One table with both a group and a distinct pair, three marks, four raw marks in it:
//   r0_c0  one mark, plain
//   r1_c0  one mark, distinct pair with r2_c0
//   r2_c0  one mark, distinct pair with r1_c0
//   r3_c0 + r4_c0  one group worth one mark, earned only when both are right
const ladderTable = () => ({
  max_marks: 3,
  options: {
    columns: ["answer"],
    rows: [
      row(cell(["fish"], 1)),
      row(cell(["fish", "amphibian", "reptile"], 1)),
      row(cell(["fish", "amphibian", "reptile"], 1)),
      row(cell(["up"], 1)),
      row(cell(["down"], 1)),
    ],
    groups: [{ id: "g1", cells: ["r3_c0", "r4_c0"], marks: 1 }],
    distinctCells: ["r1_c0", "r2_c0"],
  },
});

const ladder = [
  {
    what: "everything right, two different answers, both group cells right",
    answers: { r0_c0: "fish", r1_c0: "fish", r2_c0: "amphibian", r3_c0: "up", r4_c0: "down" },
    earned: 4,
    score: 3,
    correct: true,
  },
  {
    what: "the distinct pair repeats, so the second one earns nothing",
    answers: { r0_c0: "fish", r1_c0: "fish", r2_c0: "fish", r3_c0: "up", r4_c0: "down" },
    earned: 3,
    score: 2,
    correct: false,
  },
  {
    what: "one group cell wrong, so the group earns nothing",
    answers: { r0_c0: "fish", r1_c0: "fish", r2_c0: "amphibian", r3_c0: "up", r4_c0: "sideways" },
    earned: 3,
    score: 2,
    correct: false,
  },
  {
    what: "a repeat and a broken group: two raw marks of four, 1.5 of 3, floored to 1",
    answers: { r0_c0: "fish", r1_c0: "fish", r2_c0: "fish", r3_c0: "up", r4_c0: "sideways" },
    earned: 2,
    score: 1,
    correct: false,
  },
  {
    what: "only the plain cell right: one raw mark of four, 0.75 of 3, floored to 0",
    answers: { r0_c0: "fish", r1_c0: "zzz", r2_c0: "zzz", r3_c0: "zzz", r4_c0: "zzz" },
    earned: 1,
    score: 0,
    correct: false,
  },
  {
    what: "nothing right",
    answers: {},
    earned: 0,
    score: 0,
    correct: false,
  },
];

for (const step of ladder) {
  test(`ladder: ${step.what}`, () => {
    const result = gradeCompleteTable(ladderTable(), step.answers);
    assert.equal(result.score, step.score);
    assert.equal(result.isCorrect, step.correct);
    const raw = step.earned;
    const scaled = Math.min(3, Math.floor((raw / 4) * 3));
    assert.equal(scaled, step.score, `raw ${raw} of 4, scaled with the floor`);
  });
}

test("ladder: the floor is applied after the group and the duplicate, not before", () => {
  const answers = { r0_c0: "fish", r1_c0: "fish", r2_c0: "fish", r3_c0: "up", r4_c0: "sideways" };
  const result = gradeCompleteTable(ladderTable(), answers);
  assert.equal(result.score, 1);
  // Flooring the pre-deduction three raw marks would have given 2, so the order is pinned here.
  assert.equal(Math.min(3, Math.floor((3 / 4) * 3)), 2, "floor first would have scored 2");
  assert.equal(result.score, 1, "the duplicate and the group come off before the floor");
  assert.deepEqual(result.duplicateCells, ["r2_c0"]);
  assert.equal(result.groups.g1.earned, 0);
});

/* ---------- the other two graders, for completeness ---------- */

test("merged: matching floors partial credit", () => {
  const question = {
    max_marks: 2,
    options: {
      left: ["L1", "L2", "L3", "L4"],
      right: ["R1", "R2", "R3", "R4"],
      correct: { 0: 0, 1: 1, 2: 2, 3: 3 },
    },
  };
  const result = gradeMatching(question, [[0, 0], [1, 1], [2, 2]]);
  assert.equal(result.score, 1, "was 2 by rounding 1.5 up");
});

test("merged: per_column is available and floors too", () => {
  const question = {
    max_marks: 2,
    options: {
      columns: ["A", "B"],
      scoringMode: "per_column",
      rows: [
        { text: "r1", correct: [0] },
        { text: "r2", correct: [1] },
      ],
    },
  };
  const right = gradeTickTable(question, { 0: [0], 1: [1] });
  assert.equal(right.scoringMode, "per_column");
  assert.equal(right.correctColumns, 2);
  assert.equal(right.score, 2);
  assert.equal(right.isCorrect, true);

  const oneColumn = gradeTickTable(question, { 0: [0], 1: [] });
  assert.equal(oneColumn.correctColumns, 1);
  assert.equal(oneColumn.score, 1, "one of two columns of two marks");
});
