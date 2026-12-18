// tests/tableHeadings.test.mjs
//
// Heading cells are cells: same matcher, same groups, same marks. And a table without them is
// untouched, which is every table that existed before.

import test from "node:test";
import assert from "node:assert/strict";

import {
  getEditableCells,
  gradeCompleteTable,
  normalizeCompleteTableOptions,
  validateCompleteTableOptions,
} from "../src/lib/completeTable.js";

const withHeadings = {
  format: "complete_table",
  max_marks: 4,
  options: {
    columns: ["test", "drink A colour", "drink B colour"],
    headings: [
      { id: "h0", kind: "short", accepted: ["test"], marks: 0 },
      { id: "h1", kind: "short", accepted: ["drink a", "drink a colour"], marks: 0 },
      { id: "h2", kind: "short", accepted: ["drink b"], marks: 0 },
    ],
    rows: [
      {
        id: "r0",
        cells: [
          { id: "c0", kind: "short", accepted: ["benedict's"], marks: 0 },
          { id: "c1", kind: "short", accepted: ["blue"], marks: 0 },
          { id: "c2", kind: "short", accepted: ["red"], marks: 0 },
        ],
      },
    ],
    groups: [
      { id: "headings_written", cells: ["h0", "h1", "h2"], marks: 1, mode: "complete" },
      { id: "headings_correct", cells: ["h0", "h1", "h2"], marks: 1 },
      { id: "colours_recorded", cells: ["c0", "c1", "c2"], marks: 1, mode: "complete" },
      { id: "colours_correct", cells: ["c0", "c1", "c2"], marks: 1 },
    ],
  },
};

const noHeadings = {
  format: "complete_table",
  max_marks: 1,
  options: {
    columns: ["a"],
    rows: [{ id: "r0", cells: [{ id: "c1", kind: "short", accepted: ["blue"], marks: 1 }] }],
  },
};

test("heading cells are editable cells, graded by the same matcher", () => {
  const cells = getEditableCells(withHeadings.options).map((c) => c.id);
  assert.deepEqual(cells, ["h0", "h1", "h2", "c0", "c1", "c2"]);

  const g = gradeCompleteTable(withHeadings, {
    h0: "test", h1: "drink a colour", h2: "drink b",
    c0: "benedict's", c1: "blue", c2: "red",
  });
  assert.equal(g.cellResults.h1.isCorrect, true, "the second accepted spelling counts");
  assert.equal(g.groups.headings_correct.earned, 1);
  assert.equal(g.score, 4);
  assert.equal(g.isCorrect, true);
});

test("a heading written but wrong earns the writing mark and not the naming mark", () => {
  const g = gradeCompleteTable(withHeadings, {
    h0: "test", h1: "elephant", h2: "drink b",
    c0: "benedict's", c1: "blue", c2: "red",
  });
  assert.equal(g.groups.headings_written.earned, 1);
  assert.equal(g.groups.headings_correct.earned, 0);
  assert.equal(g.score, 3, "3 of 4, which is what the print gives him");
  assert.equal(g.isCorrect, false);
});

test("a blank heading loses both heading marks", () => {
  const g = gradeCompleteTable(withHeadings, { h0: "test", h1: "", h2: "drink b", c0: "benedict's", c1: "blue", c2: "red" });
  assert.equal(g.groups.headings_written.earned, 0);
  assert.equal(g.groups.headings_correct.earned, 0);
  assert.equal(g.score, 2);
});

test("a table with no headings normalises, grades and validates exactly as before", () => {
  const { headings } = normalizeCompleteTableOptions(noHeadings.options);
  assert.deepEqual(headings, []);
  const g = gradeCompleteTable(noHeadings, { c1: "blue" });
  assert.equal(g.score, 1);
  assert.equal(g.isCorrect, true);
  const v = validateCompleteTableOptions(noHeadings.options, { maxMarks: 1 });
  assert.equal(v.ok, true);
  assert.equal("headings" in v.value, false, "nothing is written back for a table that has none");
});

test("heading marks count toward max_marks, and a short total is still refused", () => {
  const ok = validateCompleteTableOptions(withHeadings.options, { maxMarks: 4 });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.headings.length, 3);

  const short = validateCompleteTableOptions(
    { ...withHeadings.options, groups: withHeadings.options.groups.slice(0, 2) },
    { maxMarks: 4 }
  );
  assert.equal(short.ok, false, "two marks of groups cannot reach four");
});
