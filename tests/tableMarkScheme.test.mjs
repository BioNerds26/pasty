// tests/tableMarkScheme.test.mjs
// node --test tests/tableMarkScheme.test.mjs
//
// The Reveal Mark Scheme the table formats never had. What matters is that the panel and the marker
// read the same options: if the panel says "two pairs of legs" the marker must accept "two pairs of
// legs". Each format below is pinned against the structure its grader uses.

import test from "node:test";
import assert from "node:assert/strict";

import { tableMarkScheme } from "../src/lib/tableMarkScheme.js";

test("complete_table lists every fillable cell with the answers the marker accepts", () => {
  const question = {
    format: "complete_table",
    options: {
      columns: ["structure", "function"],
      rows: [
        {
          id: "r0",
          title: "cell wall",
          cells: [
            { id: "a", kind: "given", text: "cell wall" },
            { id: "b", kind: "short", label: "function", accepted: ["support", "keeps shape"] },
          ],
        },
      ],
    },
  };
  const scheme = tableMarkScheme(question);
  assert.equal(scheme.format, "complete_table");
  assert.equal(scheme.lines.length, 1);
  assert.equal(scheme.lines[0].label, "cell wall: function");
  assert.deepEqual(scheme.lines[0].accepted, ["support", "keeps shape"]);
});

test("a row with no title is named by the words already printed in it", () => {
  const question = {
    format: "complete_table",
    options: {
      rows: [
        {
          id: "row_0",
          cells: [
            { id: "g", kind: "given", label: "leaf in Fig. 1.2", text: "leaf 1" },
            { id: "a", kind: "short", label: "name of tree", accepted: ["Ilex"] },
          ],
        },
      ],
    },
  };
  const scheme = tableMarkScheme(question);
  assert.equal(scheme.lines[0].label, "leaf 1: name of tree");
});

test("complete_table falls back to the display answer when a cell has no list", () => {
  const question = {
    format: "complete_table",
    options: {
      rows: [{ id: "r0", cells: [{ id: "a", kind: "short", label: "length", displayAnswer: "40-59 (cm)" }] }],
    },
  };
  const scheme = tableMarkScheme(question);
  assert.deepEqual(scheme.lines[0].accepted, ["40-59 (cm)"]);
});

test("tick_table names the column each row should be ticked in, and says when none should be", () => {
  const question = {
    format: "tick_table",
    options: {
      columns: ["arachnids", "crustaceans", "myriapods"],
      rows: [
        { text: "four pairs of legs", correct: [0] },
        { text: "one pair of antennae", correct: [1, 2] },
        { text: "body divided into two parts", correct: [] },
      ],
    },
  };
  const scheme = tableMarkScheme(question);
  assert.equal(scheme.format, "tick_table");
  assert.deepEqual(scheme.lines[0].accepted, ["arachnids"]);
  assert.deepEqual(scheme.lines[1].accepted, ["crustaceans", "myriapods"]);
  assert.deepEqual(scheme.lines[2].accepted, ["no tick in any column"]);
});

test("matching pairs each left item with the right items it accepts", () => {
  const question = {
    format: "matching",
    options: {
      left: ["ciliated cell", "nerve cell", "red blood cell"],
      right: ["movement of mucus", "conduction of impulses", "transport of oxygen"],
      correct: { 0: 0, 1: 1, 2: 2 },
    },
  };
  const scheme = tableMarkScheme(question);
  assert.equal(scheme.lines.length, 3);
  assert.deepEqual(scheme.lines[0], { label: "ciliated cell", accepted: ["movement of mucus"] });
  assert.deepEqual(scheme.lines[2], { label: "red blood cell", accepted: ["transport of oxygen"] });
});

test("mcq_table prints the correct row, column by column, and names the option", () => {
  const question = {
    format: "mcq_table",
    correct_option: "B",
    options: {
      headers: ["cell wall", "chloroplast"],
      A: ["present", "absent"],
      B: ["present", "present"],
      C: ["absent", "present"],
    },
  };
  const scheme = tableMarkScheme(question);
  assert.equal(scheme.label, "Option B");
  assert.deepEqual(scheme.lines, [
    { label: "cell wall", accepted: ["present"] },
    { label: "chloroplast", accepted: ["present"] },
  ]);
});

test("a format with no table, or options that are not there, gives no panel", () => {
  assert.equal(tableMarkScheme({ format: "written", options: {} }), null);
  assert.equal(tableMarkScheme({ format: "tick_table" }), null);
  assert.equal(tableMarkScheme({ format: "matching", options: { left: [], right: [] } }), null);
  assert.equal(tableMarkScheme(null), null);
});

test("before the table is checked, a heading that only says where the student writes is dropped", () => {
  const question = {
    format: "complete_table",
    options: {
      columns: ["group", "your answer"],
      rows: [
        {
          id: "row_0",
          cells: [
            { id: "g", kind: "given", text: "group 1" },
            { id: "a", kind: "short", accepted: ["crustaceans", "insects"] },
          ],
        },
      ],
    },
  };
  // Before answering, "group 1: your answer" describes an answer nobody has given.
  assert.equal(tableMarkScheme(question, { answered: false }).lines[0].label, "group 1");
  // After answering it is accurate, and the wording stays exactly as it was.
  assert.equal(tableMarkScheme(question).lines[0].label, "group 1: your answer");
  assert.equal(tableMarkScheme(question, { answered: true }).lines[0].label, "group 1: your answer");
});

test("a real column heading is kept in both states, because it names the part of the row", () => {
  const question = {
    format: "complete_table",
    options: {
      columns: ["structure", "function"],
      rows: [
        {
          id: "row_0",
          cells: [
            { id: "g", kind: "given", text: "cell wall" },
            { id: "a", kind: "short", accepted: ["support"] },
          ],
        },
      ],
    },
  };
  assert.equal(tableMarkScheme(question, { answered: false }).lines[0].label, "cell wall: function");
  assert.equal(tableMarkScheme(question).lines[0].label, "cell wall: function");
});
