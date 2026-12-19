// tests/pairing.test.mjs
//
// Two cells that only mean something together. Each cell is still matched by its own accepted list,
// and then the unit is credited only if the answers form one of the accepted combinations.

import test from "node:test";
import assert from "node:assert/strict";

import {
  gradeCompleteTable,
  normalizeCompleteTableOptions,
  validateCompleteTableOptions,
} from "../src/lib/completeTable.js";

const q = {
  format: "complete_table",
  max_marks: 2,
  options: {
    columns: ["test", "result"],
    rows: [
      {
        id: "r0",
        cells: [
          { id: "reagent", kind: "short", accepted: ["benedict's", "benedicts"], marks: 0 },
          { id: "result", kind: "short", accepted: ["blue", "brick-red"], marks: 0 },
        ],
      },
    ],
    pairs: [
      {
        id: "reagent_result",
        cells: ["reagent", "result"],
        marks: 2,
        combinations: [
          ["benedict's", "brick-red"],
          ["benedict's", "blue"],
        ],
      },
    ],
  },
};

test("the right reagent beside the right result earns the unit", () => {
  const g = gradeCompleteTable(q, { reagent: "benedicts", result: "blue" });
  assert.equal(g.pairs.reagent_result.isCorrect, true, "a spelling variant of the reagent still matches");
  assert.equal(g.score, 2);
  assert.equal(g.isCorrect, true);
});

test("the right reagent beside a result the reagent cannot give earns nothing", () => {
  const g = gradeCompleteTable(q, { reagent: "benedict's", result: "lilac" });
  assert.equal(g.pairs.reagent_result.isCorrect, false);
  assert.equal(g.score, 0, "marked separately this would have paid for the reagent; the paper does not");
  assert.equal(g.isCorrect, false);
});

test("a cell inside a pair earns nothing on its own", () => {
  const g = gradeCompleteTable(q, { reagent: "benedict's", result: "" });
  assert.equal(g.score, 0);
});

test("the pair is graded through the ordinary matcher, not a second one", () => {
  const g = gradeCompleteTable(q, { reagent: "Benedict's ", result: "Brick-red" });
  assert.equal(g.pairs.reagent_result.isCorrect, true, "case, trailing space and hyphen handling are the cell's own");
  assert.equal(g.score, 2);
});

test("the validator refuses a pair it could not score, and counts its marks", () => {
  const ok = validateCompleteTableOptions(q.options, { maxMarks: 2 });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.pairs.length, 1);

  const noCombos = validateCompleteTableOptions({ ...q.options, pairs: [{ id: "p", cells: ["reagent", "result"], marks: 2, combinations: [] }] }, { maxMarks: 2 });
  assert.equal(noCombos.ok, false);
  assert.match(noCombos.error, /combinations/);

  const wrongWidth = validateCompleteTableOptions({ ...q.options, pairs: [{ id: "p", cells: ["reagent", "result"], marks: 2, combinations: [["benedict's"]] }] }, { maxMarks: 2 });
  assert.equal(wrongWidth.ok, false);
  assert.match(wrongWidth.error, /combination/i);

  const short = validateCompleteTableOptions({ ...q.options, pairs: [{ id: "p", cells: ["reagent", "result"], marks: 1, combinations: [["benedict's", "blue"]] }] }, { maxMarks: 2 });
  assert.equal(short.ok, false, "one mark of pair cannot reach two");
});

test("a table with no pairs is untouched", () => {
  const plain = { format: "complete_table", max_marks: 1, options: { columns: ["a"], rows: [{ id: "r0", cells: [{ id: "c1", kind: "short", accepted: ["blue"], marks: 1 }] }] } };
  const { pairs } = normalizeCompleteTableOptions(plain.options);
  assert.deepEqual(pairs, []);
  const g = gradeCompleteTable(plain, { c1: "blue" });
  assert.equal(g.score, 1);
  assert.deepEqual(g.pairs, {});
});
