// The card asks resolveQuestionKind before it draws anything. These tests are the safety rule the
// parent set: a row that claims a new kind but does not carry what it needs must fall back to the
// old shape, never reach the new renderer half-built.

import test from "node:test";
import assert from "node:assert/strict";

import {
  BANK_SELECTION,
  EQUATION_BALANCE,
  EQUATION_COMPLETE,
  EQUATION_WRITE,
  resolveQuestionKind,
} from "../src/lib/questionKind.js";

const bankOptions = {
  type: "bank_selection",
  keyLabel: "letter",
  bank: [
    { key: "A", text: "Fe3+ + 3OH- -> Fe(OH)3" },
    { key: "B", text: "H+ + OH- -> H2O" },
  ],
};

test("a complete bank row resolves to the bank kind", () => {
  const question = { max_marks: 1, correct_option: "B", options: bankOptions };
  assert.equal(resolveQuestionKind(question), BANK_SELECTION);
});

test("a bank with fewer than two items falls back", () => {
  const question = { max_marks: 1, correct_option: "A", options: { ...bankOptions, bank: [bankOptions.bank[0]] } };
  assert.equal(resolveQuestionKind(question), null);
});

test("a bank whose correct key is not in the bank falls back", () => {
  const question = { max_marks: 1, correct_option: "Z", options: bankOptions };
  assert.equal(resolveQuestionKind(question), null);
});

test("a bank with no correct key at all falls back", () => {
  const question = { max_marks: 1, correct_option: null, options: bankOptions };
  assert.equal(resolveQuestionKind(question), null);
});

test("the three equation modes resolve to their own kinds", () => {
  const balance = {
    max_marks: 1,
    options: {
      type: "equation",
      mode: "balance",
      skeleton: { left: [{ formula: "NH3", given: true }, { formula: "O2" }], right: [{ formula: "NO" }, { formula: "H2O" }] },
      accepted: [[5, 4, 6]],
    },
  };
  assert.equal(resolveQuestionKind(balance), EQUATION_BALANCE);

  const complete = {
    max_marks: 2,
    options: {
      type: "equation",
      mode: "complete",
      skeleton: { left: [{ formula: "Zn(NO3)2", given: true }], right: [{ formula: "ZnO" }] },
      accepted: ["Zn(NO3)2 -> ZnO + NO2"],
    },
  };
  assert.equal(resolveQuestionKind(complete), EQUATION_COMPLETE);

  const write = {
    max_marks: 2,
    options: { type: "equation", mode: "write", accepted: ["H2 + O2 -> H2O"] },
  };
  assert.equal(resolveQuestionKind(write), EQUATION_WRITE);
});

test("an equation with no accepted answer falls back", () => {
  const question = { max_marks: 2, options: { type: "equation", mode: "write", accepted: [] } };
  assert.equal(resolveQuestionKind(question), null);
});

test("a balance question whose vectors do not match its blanks falls back", () => {
  const question = {
    max_marks: 1,
    options: {
      type: "equation",
      mode: "balance",
      skeleton: { left: [{ formula: "NH3", given: true }, { formula: "O2" }], right: [{ formula: "NO" }, { formula: "H2O" }] },
      accepted: [[5, 4]],
    },
  };
  assert.equal(resolveQuestionKind(question), null);
});

test("every existing format and every unknown type falls back to the old card", () => {
  for (const format of ["mcq", "mcq_table", "tick_table", "matching", "complete_table", "written", "numeric"]) {
    assert.equal(resolveQuestionKind({ format, options: [] }), null);
  }
  assert.equal(resolveQuestionKind({ options: { type: "something_new" } }), null);
  assert.equal(resolveQuestionKind({ options: null }), null);
  assert.equal(resolveQuestionKind({}), null);
});

test("options stored as a JSON string are read, not ignored", () => {
  const question = { max_marks: 1, correct_option: "B", options: JSON.stringify(bankOptions) };
  assert.equal(resolveQuestionKind(question), BANK_SELECTION);
});
