// tests/integrityFixes.test.mjs
// node --test tests/integrityFixes.test.mjs
//
// Two live-row defects found while auditing:
//   1. complete_table credits a cell the author marked 0 as 1 mark, so those rows over-score.
//   2. the guest practice page gives up after a single dropped request.
//
// The isCorrect decision is pinned here on purpose: it is a decision, not an accident.

import test from "node:test";
import assert from "node:assert/strict";

import { gradeCompleteTable, normalizeCompleteTableOptions } from "../src/lib/completeTable.js";
import { withOneRetry } from "../src/lib/retry.js";

const table = (cells, maxMarks) => ({
  max_marks: maxMarks,
  options: {
    columns: ["answer"],
    rows: cells.map((c) => ({ cells: [c] })),
  },
});

const cell = (accepted, marks) => ({
  kind: "short",
  accepted,
  ...(marks === undefined ? {} : { marks }),
});

/* ------------------------------ 0-mark cells ------------------------------ */

test("a cell marked 0 keeps 0 marks", () => {
  const { rows } = normalizeCompleteTableOptions(
    table([cell(["a"], 1), cell(["b"], 0)], 1).options
  );
  assert.equal(rows[0].cells[0].marks, 1);
  assert.equal(rows[1].cells[0].marks, 0, "0 is a real value, not a missing one");
});

test("an absent, blank or unreadable mark still falls back to 1", () => {
  for (const marks of [undefined, null, "", "abc", -2]) {
    const { rows } = normalizeCompleteTableOptions(table([cell(["a"], marks)], 1).options);
    assert.equal(rows[0].cells[0].marks, 1, `marks ${JSON.stringify(marks)}`);
  }
});

test("a 0-mark companion cell cannot take a mark away", () => {
  const q = table([cell(["liver"], 1), cell(["companion"], 0)], 1);
  const right = gradeCompleteTable(q, { r0_c0: "liver", r1_c0: "companion" });
  assert.equal(right.score, 1);
  assert.equal(right.isCorrect, true);

  const companionWrong = gradeCompleteTable(q, { r0_c0: "liver", r1_c0: "wrong" });
  assert.equal(companionWrong.score, 1, "the marked cell still earns its mark");
  assert.equal(
    companionWrong.isCorrect,
    true,
    "a 0-mark cell cannot block full marks: it earns nothing, so it cannot cost anything"
  );
  assert.equal(companionWrong.correctCells, 1);
  assert.equal(companionWrong.totalCells, 2);
  assert.equal(companionWrong.correctMarkedCells, 1);
  assert.equal(companionWrong.totalMarkedCells, 1);
});

test("a wrong marked cell still blocks full marks", () => {
  const q = table([cell(["liver"], 1), cell(["companion"], 0)], 1);
  const r = gradeCompleteTable(q, { r0_c0: "kidney", r1_c0: "companion" });
  assert.equal(r.score, 0);
  assert.equal(r.isCorrect, false);
});

test("rows with no 0-mark cells score exactly as they did before", () => {
  const q = table([cell(["mitochondria"], 1), cell(["glucose"], 1), cell(["L"], 1)], 3);
  const all = gradeCompleteTable(q, { r0_c0: "mitochondria", r1_c0: "glucose", r2_c0: "L" });
  assert.equal(all.score, 3);
  assert.equal(all.isCorrect, true);
  const two = gradeCompleteTable(q, { r0_c0: "mitochondria", r1_c0: "glucose", r2_c0: "K" });
  assert.equal(two.score, 2);
  assert.equal(two.isCorrect, false);
  assert.equal(two.correctCells, 2);
  assert.equal(two.totalMarkedCells, 3);
});

test("a table where every cell is 0 marks is never correct", () => {
  const q = table([cell(["a"], 0)], 1);
  const r = gradeCompleteTable(q, { r0_c0: "a" });
  assert.equal(r.score, 0);
  assert.equal(r.isCorrect, false);
});

/* ------------------------------ one retry ------------------------------ */

test("a read that works first time is attempted once", async () => {
  let calls = 0;
  const value = await withOneRetry(
    async () => {
      calls += 1;
      return "rows";
    },
    { sleep: async () => {} }
  );
  assert.equal(value, "rows");
  assert.equal(calls, 1);
});

test("one dropped request is retried after the delay, and the error is reported", async () => {
  let calls = 0;
  const slept = [];
  const reported = [];
  const value = await withOneRetry(
    async () => {
      calls += 1;
      if (calls === 1) throw new Error("network");
      return "rows";
    },
    { delayMs: 25, sleep: async (ms) => slept.push(ms), onRetry: (e) => reported.push(e.message) }
  );
  assert.equal(value, "rows");
  assert.equal(calls, 2);
  assert.deepEqual(slept, [25], "the retry waits before trying again");
  assert.deepEqual(reported, ["network"], "the first error is reported, so it can be logged");
});

test("two failures in a row still fail, with the second error", async () => {
  let calls = 0;
  await assert.rejects(
    withOneRetry(
      async () => {
        calls += 1;
        throw new Error(`attempt ${calls}`);
      },
      { sleep: async () => {} }
    ),
    /attempt 2/
  );
  assert.equal(calls, 2, "exactly one retry, never a loop");
});

test("a logger that throws does not stop the retry", async () => {
  let calls = 0;
  const value = await withOneRetry(
    async () => {
      calls += 1;
      if (calls === 1) throw new Error("network");
      return "rows";
    },
    {
      sleep: async () => {},
      onRetry: () => {
        throw new Error("logger broke");
      },
    }
  );
  assert.equal(value, "rows");
  assert.equal(calls, 2);
});

/* ------------------------------ linked groups ------------------------------ */
//
// Some tables mark a linked set of boxes: the marks belong to the set, not to any one box.
// A group earns only when every cell in it is right, and a cell in a group earns nothing alone.

const groupedTable = (cells, groups, maxMarks) => ({
  max_marks: maxMarks,
  options: {
    columns: ["answer"],
    rows: cells.map((c) => ({ cells: [c] })),
    ...(groups === undefined ? {} : { groups }),
  },
});

const pair = (groups) =>
  groupedTable([cell(["A"], 1), cell(["B"], 1)], groups, 2);

const bothRight = { r0_c0: "A", r1_c0: "B" };

test("a complete group earns its marks", () => {
  const r = gradeCompleteTable(pair([{ id: "g1", cells: ["r0_c0", "r1_c0"], marks: 2 }]), bothRight);
  assert.equal(r.score, 2);
  assert.equal(r.isCorrect, true);
  assert.equal(r.groups.g1.earned, 2);
  assert.equal(r.groups.g1.isCorrect, true);
  assert.deepEqual(r.groupErrors, []);
});

test("one wrong cell in a group earns nothing for the whole group", () => {
  const r = gradeCompleteTable(pair([{ id: "g1", cells: ["r0_c0", "r1_c0"], marks: 2 }]), {
    r0_c0: "A",
    r1_c0: "Z",
  });
  assert.equal(r.groups.g1.earned, 0);
  assert.equal(r.groups.g1.isCorrect, false);
  assert.equal(r.score, 0);
  assert.equal(r.isCorrect, false);
});

test("one blank cell in a group earns nothing for the whole group", () => {
  const r = gradeCompleteTable(pair([{ id: "g1", cells: ["r0_c0", "r1_c0"], marks: 2 }]), {
    r0_c0: "A",
  });
  assert.equal(r.groups.g1.earned, 0);
  assert.equal(r.score, 0);
  assert.equal(r.isCorrect, false);
});

test("a cell inside a group earns nothing on its own", () => {
  const r = gradeCompleteTable(pair([{ id: "g1", cells: ["r0_c0", "r1_c0"], marks: 2 }]), {
    r0_c0: "A",
  });
  assert.equal(r.cellResults.r0_c0.isCorrect, true, "the cell itself is right");
  assert.equal(r.correctCells, 1);
  assert.equal(r.score, 0, "but its mark is the group's, and the group is incomplete");
  assert.equal(r.totalMarkedCells, 0, "no cell is scored on its own here");
});

test("a group and a separate marked cell are scored independently", () => {
  const q = groupedTable(
    [cell(["A"], 1), cell(["B"], 1), cell(["C"], 1)],
    [{ id: "g1", cells: ["r0_c0", "r1_c0"], marks: 2 }],
    3
  );
  const full = gradeCompleteTable(q, { r0_c0: "A", r1_c0: "B", r2_c0: "C" });
  assert.equal(full.score, 3);
  assert.equal(full.isCorrect, true);
  assert.equal(full.totalMarkedCells, 1, "only r2_c0 is scored per cell");

  const halfGroup = gradeCompleteTable(q, { r0_c0: "A", r1_c0: "Z", r2_c0: "C" });
  assert.equal(halfGroup.score, 1, "the separate cell still earns its mark");
  assert.equal(halfGroup.isCorrect, false, "the incomplete group blocks full marks");
});

test("a table with no groups scores exactly as it did before groups existed", () => {
  const cells = [cell(["A"], 1), cell(["B"], 1), cell(["C"], 1)];
  const withoutKey = groupedTable(cells, undefined, 3);
  const withEmptyList = groupedTable(cells, [], 3);
  assert.equal("groups" in withoutKey.options, false);
  for (const answers of [
    { r0_c0: "A", r1_c0: "B", r2_c0: "C" },
    { r0_c0: "A", r1_c0: "B", r2_c0: "Z" },
    { r0_c0: "Z", r1_c0: "Z", r2_c0: "Z" },
    {},
  ]) {
    const a = gradeCompleteTable(withoutKey, answers);
    const b = gradeCompleteTable(withEmptyList, answers);
    assert.equal(a.score, b.score);
    assert.equal(a.isCorrect, b.isCorrect);
    assert.deepEqual(a.groupErrors, []);
    assert.deepEqual(b.groupErrors, []);
  }
});

test("a group pointing at a cell that does not exist fails loudly instead of awarding", () => {
  const q = pair([{ id: "g1", cells: ["r0_c0", "r9_c9"], marks: 2 }]);
  const r = gradeCompleteTable(q, bothRight);
  assert.equal(r.groupErrors.length, 1, "an unscorable group is reported, never ignored");
  assert.match(r.groupErrors[0], /r9_c9/, "the message names the cell that is missing");
  assert.equal(r.groups.g1.error, true);
  assert.equal(r.groups.g1.earned, 0);
  assert.equal(r.isCorrect, false, "it must never quietly award the group");
});

test("a group with no cells, or with no marks, is reported too", () => {
  const empty = gradeCompleteTable(pair([{ id: "g1", cells: [], marks: 2 }]), bothRight);
  assert.match(empty.groupErrors[0], /no cells/);
  const unmarked = gradeCompleteTable(pair([{ id: "g1", cells: ["r0_c0"], marks: undefined }]), bothRight);
  assert.match(unmarked.groupErrors[0], /number of marks/);
  assert.equal(unmarked.isCorrect, false);
});

test("a broken group is logged, so it can be diagnosed from the console", () => {
  const seen = [];
  const realError = console.error;
  console.error = (...args) => seen.push(args);
  try {
    gradeCompleteTable(pair([{ id: "g1", cells: ["r0_c0", "r9_c9"], marks: 2 }]), bothRight);
    gradeCompleteTable(pair([{ id: "g1", cells: ["r0_c0", "r1_c0"], marks: 2 }]), bothRight);
  } finally {
    console.error = realError;
  }
  assert.equal(seen.length, 1, "only the broken group logs");
  assert.match(String(seen[0][0]), /complete_table/);
  assert.match(JSON.stringify(seen[0][1]), /r9_c9/);
});
