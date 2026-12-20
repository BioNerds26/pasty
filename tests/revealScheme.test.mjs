// tests/revealScheme.test.mjs
// node --test tests/revealScheme.test.mjs
//
// Reveal Mark Scheme, before answering, on every format that has a scheme.
//
// What matters is coverage and honesty: every format that holds an answer a student can read has a
// panel, every format whose scheme lives somewhere else returns null so no empty button is drawn,
// and a row with nothing to reveal shows nothing. Each case pins the structure its own grader reads.

import test from "node:test";
import assert from "node:assert/strict";

import { revealScheme } from "../src/lib/revealScheme.js";

test("a complete table lists every fillable cell, the way it does after checking", () => {
  const question = {
    format: "complete_table",
    options: {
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
  const scheme = revealScheme(question);
  assert.equal(scheme.format, "complete_table");
  assert.deepEqual(scheme.lines[0].accepted, ["crustaceans", "insects"]);
});

test("the table formats the panel already covered still come through it", () => {
  const tick = revealScheme({
    format: "tick_table",
    options: { columns: ["yes", "no"], rows: [{ text: "has legs", correct: [0] }] },
  });
  assert.equal(tick.format, "tick_table");
  assert.deepEqual(tick.lines[0].accepted, ["yes"]);

  const matching = revealScheme({
    format: "matching",
    options: { left: ["water"], right: ["H2O"], correct: [0] },
  });
  assert.equal(matching.format, "matching");
  assert.deepEqual(matching.lines[0].accepted, ["H2O"]);

  const mcqTable = revealScheme({
    format: "mcq_table",
    correct_option: "B",
    options: { headers: ["structure", "function"], A: ["a", "b"], B: ["cell wall", "support"] },
  });
  assert.equal(mcqTable.format, "mcq_table");
  assert.equal(mcqTable.label, "Option B");
});

test("two named items become one line of every answer the marking accepts", () => {
  const scheme = revealScheme({
    format: "distinct_answers",
    max_marks: 2,
    options: {
      items: [
        { id: "birds", accepted: ["birds", "bird"], displayAnswer: "birds" },
        { id: "fish", accepted: ["fish"], displayAnswer: "fish" },
        { id: "mammals", accepted: ["mammals"], displayAnswer: "mammals" },
      ],
    },
  });
  assert.equal(scheme.format, "distinct_answers");
  assert.equal(scheme.lines.length, 1);
  assert.equal(scheme.lines[0].label, "Any 2, in any order");
  assert.deepEqual(scheme.lines[0].accepted, ["birds", "fish", "mammals"]);
});

test("a number shows the written answer the marking accepts, not its other spellings", () => {
  const scheme = revealScheme({
    format: "numeric",
    options: { value: 1150, unit: "%", accepted: [1150], displayAnswer: "1150 %" },
  });
  assert.equal(scheme.format, "numeric");
  assert.deepEqual(scheme.lines, [{ label: "Answer", accepted: ["1150 %"] }]);

  const built = revealScheme({ format: "numeric", options: { value: 1150, unit: "%" } });
  assert.deepEqual(built.lines[0].accepted, ["1150 %"]);
});

test("a labelled diagram names every letter the student has to fill", () => {
  const scheme = revealScheme({
    format: "label_diagram",
    options: {
      labels: [
        { letter: "A", accepted: ["liver", "the liver"] },
        { letter: "B", accepted: ["kidney"] },
      ],
    },
  });
  assert.equal(scheme.format, "label_diagram");
  assert.deepEqual(scheme.lines, [
    { label: "Label A", accepted: ["liver", "the liver"] },
    { label: "Label B", accepted: ["kidney"] },
  ]);
});

test("a comparison keeps its groups, because the group is what carries the cap", () => {
  const scheme = revealScheme({
    format: "comparison",
    options: {
      leftLabel: "fish",
      rightLabel: "amphibian",
      groups: [
        {
          id: "similarities",
          label: "Similarities",
          mode: "single",
          cap: 3,
          items: [{ id: "heart", accepted: ["both have a heart"], displayAnswer: "both have a heart" }],
        },
        {
          id: "differences",
          label: "Differences",
          mode: "pair",
          cap: 3,
          items: [
            {
              id: "circuit",
              left: ["single circulatory system"],
              right: ["double circulatory system"],
              displayAnswer: "fish: single, amphibian: double",
            },
          ],
        },
      ],
    },
  });
  assert.equal(scheme.format, "comparison");
  assert.deepEqual(scheme.lines, [
    { label: "Similarities", accepted: ["both have a heart"] },
    { label: "Differences (fish / amphibian)", accepted: ["fish: single, amphibian: double"] },
  ]);
});

test("a written question and a single choice build nothing: their scheme is already on the page", () => {
  assert.equal(
    revealScheme({ format: "written", mark_scheme_points: ["movement", "respiration"], max_marks: 2 }),
    null
  );
  assert.equal(revealScheme({ format: "mcq", correct_option: "D", max_marks: 1 }), null);
});

test("a row with nothing to reveal shows no button rather than an empty panel", () => {
  assert.equal(revealScheme({ format: "complete_table", options: { rows: [] } }), null);
  assert.equal(revealScheme({ format: "distinct_answers", options: { items: [] } }), null);
  assert.equal(revealScheme({ format: "numeric", options: {} }), null);
  assert.equal(revealScheme({ format: "comparison", options: { groups: [] } }), null);
  assert.equal(revealScheme({ format: "label_diagram", options: { labels: [] } }), null);
  assert.equal(revealScheme({}), null);
});

test("options that cannot be read never throw, they just show nothing", () => {
  for (const format of ["complete_table", "tick_table", "matching", "mcq_table", "distinct_answers", "numeric", "comparison", "label_diagram"]) {
    assert.doesNotThrow(() => revealScheme({ format, options: "not json at all" }));
  }
});

test("revealScheme passes the answered state through to the table wording", () => {
  const question = {
    format: "complete_table",
    options: {
      columns: ["component", "your answer"],
      rows: [
        {
          id: "row_0",
          cells: [
            { id: "g", kind: "given", text: "component 1" },
            { id: "a", kind: "short", accepted: ["vitamins"] },
          ],
        },
      ],
    },
  };
  assert.equal(revealScheme(question, { answered: false }).lines[0].label, "component 1");
  assert.equal(revealScheme(question).lines[0].label, "component 1: your answer");
});

test("neither choice format gets a reveal before answering", () => {
  const mcqTable = {
    format: "mcq_table",
    correct_option: "B",
    options: { headers: ["structure", "function"], A: ["a", "b"], B: ["cell wall", "support"] },
  };
  // A student picking a row finds out when they pick, so nothing opens first.
  assert.equal(revealScheme(mcqTable, { answered: false }), null);
  assert.equal(revealScheme({ format: "mcq", correct_option: "D" }, { answered: false }), null);
  // After choosing, an mcq_table keeps the panel it has always shown after checking.
  assert.equal(revealScheme(mcqTable, { answered: true }).format, "mcq_table");
  // A single choice never has one: its answer is the status line under the options.
  assert.equal(revealScheme({ format: "mcq", correct_option: "D" }, { answered: true }), null);
});
