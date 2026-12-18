// tests/groupComplete.test.mjs
//
// The paper pays two different marks over the same set of cells: one for recording a value in
// every cell, one for every value being right. The second is a correctness group, which the format
// already had. This is the first.

import test from "node:test";
import assert from "node:assert/strict";

import {
  gradeCompleteTable,
  normalizeCompleteTableOptions,
  validateCompleteTableOptions,
} from "../src/lib/completeTable.js";

const table = (groups) => ({
  format: "complete_table",
  max_marks: 2,
  options: {
    columns: ["test", "a", "b", "c"],
    rows: [
      { id: "r0", cells: [{ id: "x1", kind: "given", text: "benedict's" }, { id: "v1", kind: "short", accepted: ["blue"] }, { id: "v2", kind: "short", accepted: ["blue"] }, { id: "v3", kind: "short", accepted: ["red"] }] },
    ],
    groups,
  },
});

const both = table([
  { id: "recorded", cells: ["v1", "v2", "v3"], marks: 1, mode: "complete" },
  { id: "correct", cells: ["v1", "v2", "v3"], marks: 1 },
]);

test("a completeness group pays for a value in every cell, right or wrong", () => {
  const g = gradeCompleteTable(both, { v1: "blue", v2: "blue", v3: "green" });
  assert.equal(g.groups.recorded.earned, 1, "all three filled, one wrong, the recording mark is still earned");
  assert.equal(g.groups.recorded.mode, "complete");
  assert.equal(g.groups.recorded.isCorrect, false, "a completeness group is not correct on a wrong value");
  assert.equal(g.groups.correct.earned, 0);
  assert.equal(g.score, 1, "one of the two printed marks");
  assert.equal(g.isCorrect, false);
});

test("a completeness group pays nothing when one cell is left empty", () => {
  const g = gradeCompleteTable(both, { v1: "blue", v2: "blue", v3: "" });
  assert.equal(g.groups.recorded.earned, 0);
  assert.equal(g.groups.recorded.filled, false);
  assert.equal(g.score, 0);
});

test("a completeness group pays in full when every value is also right", () => {
  const g = gradeCompleteTable(both, { v1: "blue", v2: "blue", v3: "red" });
  assert.equal(g.groups.recorded.earned, 1);
  assert.equal(g.groups.correct.earned, 1);
  assert.equal(g.score, 2);
  assert.equal(g.isCorrect, true);
});

test("a group with no mode is a correctness group, exactly as before", () => {
  const { groups } = normalizeCompleteTableOptions(both.options);
  assert.equal(groups[0].mode, "complete");
  assert.equal(groups[1].mode, "correct");
  const g = gradeCompleteTable(both, { v1: "blue", v2: "blue", v3: "green" });
  assert.equal(g.groups.correct.earned, 0, "one wrong value still costs the correctness mark");
});

test("the validator carries the mode through and refuses a mode it does not know", () => {
  const ok = validateCompleteTableOptions(both.options, { maxMarks: 2 });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.groups[0].mode, "complete");
  assert.equal("mode" in ok.value.groups[1], false, "a plain correctness group is written exactly as before");

  const bad = validateCompleteTableOptions(table([{ id: "g", cells: ["v1"], marks: 1, mode: "partial" }]).options, { maxMarks: 2 });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /mode/);
});
