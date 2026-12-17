// tests/missAnswer.test.mjs
// node --test tests/missAnswer.test.mjs
//
// The answer shown under a miss on the /try result screen. These cases pin the four things that decide
// whether a student learns anything there: the right pairs, the right ticks, the right cell contents, and
// the fallback to the mark scheme when a row has no answer data at all.

import test from "node:test";
import assert from "node:assert/strict";

import { hasOwnAnswer, missAnswer } from "../src/lib/missAnswer.js";

test("matching: the correct pairs come back as text, in order", () => {
  const q = {
    format: "matching",
    options: {
      left: ["sexual reproduction", "asexual reproduction"],
      right: ["involves gametes", "one parent", "no gametes"],
      correct: { 0: 0, 1: 1 },
    },
  };
  const a = missAnswer(q);
  assert.equal(a.kind, "pairs");
  assert.deepEqual(a.pairs, [
    { left: "sexual reproduction", right: "involves gametes" },
    { left: "asexual reproduction", right: "one parent" },
  ]);
  assert.equal(hasOwnAnswer(q), true);
});

test("matching: a left item may carry more than one link", () => {
  const q = {
    format: "matching",
    options: {
      left: ["enzyme"],
      right: ["starch", "protein"],
      correct: { 0: [0, 1] },
    },
  };
  const a = missAnswer(q);
  assert.equal(a.kind, "pairs");
  assert.deepEqual(a.pairs, [
    { left: "enzyme", right: "starch" },
    { left: "enzyme", right: "protein" },
  ]);
});

test("tick table: every row says whether it earns a tick", () => {
  const q = {
    format: "tick_table",
    options: {
      columns: ["Tick"],
      rows: [
        { text: "four pairs of legs", correct: [0] },
        { text: "one pair of antennae", correct: [0] },
        { text: "body in two parts", correct: [] },
      ],
    },
  };
  const a = missAnswer(q);
  assert.equal(a.kind, "ticks");
  assert.deepEqual(
    a.rows.map((r) => [r.text, r.ticked]),
    [
      ["four pairs of legs", ["Tick"]],
      ["one pair of antennae", ["Tick"]],
      ["body in two parts", []],
    ]
  );
});

test("tick table: a two-column grid names the column to tick", () => {
  const q = {
    format: "tick_table",
    options: {
      columns: ["Arachnids", "Insects"],
      rows: [
        { text: "four pairs of legs", correct: [0] },
        { text: "three pairs of legs", correct: [1] },
      ],
    },
  };
  const a = missAnswer(q);
  assert.equal(a.kind, "ticks");
  assert.deepEqual(a.rows[0].ticked, ["Arachnids"]);
  assert.deepEqual(a.rows[1].ticked, ["Insects"]);
});

test("complete table: the answer and the marks of every editable cell", () => {
  const q = {
    format: "complete_table",
    options: {
      columns: ["Feature", "Meiosis", "Mitosis"],
      rows: [
        {
          title: "Meiosis",
          cells: [
            { kind: "given", text: "Meiosis" },
            { kind: "short", label: "Number of divisions", accepted: ["two"], marks: 1 },
            { kind: "choice", label: "Daughter cells", choices: ["same", "different"], accepted: ["different"], marks: 1 },
          ],
        },
      ],
    },
  };
  const a = missAnswer(q);
  assert.equal(a.kind, "cells");
  assert.deepEqual(a.rows[0].cells, [
    { label: "Number of divisions", answer: "two", marks: 1 },
    { label: "Daughter cells", answer: "different", marks: 1 },
  ]);
});

test("multiple choice: the letter, plus the option's own text when the row has it", () => {
  const table = {
    format: "mcq_table",
    correct_option: "B",
    options: { A: ["cell wall", "chloroplast"], B: ["cytoplasm", "ribosomes"] },
  };
  const a = missAnswer(table);
  assert.equal(a.kind, "option");
  assert.equal(a.letter, "B");
  assert.equal(a.text, "cytoplasm · ribosomes");

  const plain = { format: "mcq", correct_option: "C", options: [{ key: "A", text: "one" }, { key: "C", text: "three" }] };
  assert.deepEqual(missAnswer(plain), { kind: "option", letter: "C", text: "three" });
});

test("no answer data falls back to the mark scheme, and says so", () => {
  const q = { format: "tick_table", options: { columns: ["Tick"], rows: [{ text: "a statement" }] }, mark_scheme: "1 mark for the tick" };
  const a = missAnswer(q);
  assert.equal(a.kind, "scheme");
  assert.equal(hasOwnAnswer(q), false);
});

test("no answer data and no scheme shows nothing rather than an invented answer", () => {
  assert.equal(missAnswer({ format: "matching", options: {} }).kind, "none");
  assert.equal(missAnswer({}).kind, "none");
  assert.equal(hasOwnAnswer({ format: "complete_table", options: {} }), false);
});
