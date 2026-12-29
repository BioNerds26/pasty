// tests/ruleMarkedRow.test.mjs
// node --test tests/ruleMarkedRow.test.mjs
//
// A rule-marked question is a normal written row whose kind lives in options.type. `format` is an
// enum in the database, and a kind is not one of its values, so anything that writes a kind into
// the column is refused by Postgres before a single row lands. These tests hold that line and
// prove the card does not need `format` to draw the new kinds.

import test from "node:test";
import assert from "node:assert/strict";

import {
  DB_QUESTION_FORMATS,
  ANSWER_KIND_LABELS,
  RULE_MARKED_KINDS,
  WRITTEN_PAPER_FORMATS,
  formatOptionsForPaper,
  ruleMarkedKind,
} from "../src/lib/writtenFormats.js";
import { BANK_SELECTION, resolveQuestionKind } from "../src/lib/questionKind.js";

const OPTIONS = {
  type: "bank_selection",
  keyLabel: "letter",
  bankHeader: "Some symbol equations and word equations, A to J, are shown.",
  bank: [
    { key: "A", text: "Fe3+ + 3OH- -> Fe(OH)3" },
    { key: "B", text: "H+ + OH- -> H2O" },
  ],
  accepted: ["B"],
};

/* --------------------------- the column stays inside the enum --------------------------- */

// The list the batch emitter checks a row against before it writes the insert. It holds only the
// values this code writes itself, so the assertion below is about what we produce, not a claim
// about the live enum.
test("the values this code writes into the format column are the plain ones", () => {
  for (const value of DB_QUESTION_FORMATS) {
    assert.equal(typeof value, "string");
    assert.equal(value.includes(" "), false);
  }
});

test("no rule-marked kind is offered as a format, on any paper", () => {
  for (const kind of RULE_MARKED_KINDS) {
    assert.equal(WRITTEN_PAPER_FORMATS.includes(kind), false, `${kind} must not be a format`);
    assert.equal(DB_QUESTION_FORMATS.includes(kind), false, `${kind} must not be in the enum list`);
    for (const paper of ["paper_1", "paper_2", "paper_3", "paper_4", "paper_6", "paper_1b"]) {
      assert.equal(formatOptionsForPaper(paper).includes(kind), false, `${paper} must not offer ${kind} as a format`);
    }
  }
});

test("every rule-marked kind has a label for the answer-type select", () => {
  for (const kind of RULE_MARKED_KINDS) {
    assert.ok(ANSWER_KIND_LABELS[kind], `${kind} needs a label in the answer-type select`);
  }
});

/* --------------------------- reading the kind back --------------------------- */

test("the kind is read from a saved options object and from the form's JSON text", () => {
  assert.equal(ruleMarkedKind(OPTIONS), "bank_selection");
  assert.equal(ruleMarkedKind(JSON.stringify(OPTIONS)), "bank_selection");
  assert.equal(ruleMarkedKind('{ "type": "bank_selection" }'), "bank_selection");
});

test("anything that is not a rule-marked kind reads as empty, never as a guess", () => {
  assert.equal(ruleMarkedKind(""), "");
  assert.equal(ruleMarkedKind(null), "");
  assert.equal(ruleMarkedKind("{oops}"), "");
  assert.equal(ruleMarkedKind({ type: "numeric" }), "");
  assert.equal(ruleMarkedKind({ type: "written" }), "");
  assert.equal(ruleMarkedKind([{ type: "bank_selection" }]), "");
});

/* --------------------------- the card does not need format --------------------------- */

test("a written row carrying the kind is drawn as bank selection", () => {
  assert.equal(resolveQuestionKind({ format: "written", correct_option: "B", options: OPTIONS }), BANK_SELECTION);
});

test("the same row without the kind stays the old written card", () => {
  assert.equal(resolveQuestionKind({ format: "written", options: null }), null);
  assert.equal(resolveQuestionKind({ format: "written", options: { type: "numeric", value: 1 } }), null);
});

test("a row that names the kind but cannot be answered falls back instead of breaking", () => {
  const halfBuilt = { format: "written", correct_option: "Z", options: { ...OPTIONS, accepted: ["Z"] } };
  assert.equal(resolveQuestionKind(halfBuilt), null, "a key that is not in the bank must fall back");
  assert.equal(resolveQuestionKind({ format: "written", options: { ...OPTIONS, bank: [] } }), null);
});
