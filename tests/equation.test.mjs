// The balance question is the real one printed on 0620/41 May/June 2025:
// "Balance the symbol equation: 4NH3 + ....O2  ....NO + ....H2O"  -> 4NH3 + 5O2 -> 4NO + 6H2O

import test from "node:test";
import assert from "node:assert/strict";

import {
  gradeBalance,
  gradeComplete,
  gradeEquation,
  parseEquation,
  parseFormula,
  sameEquation,
  validateBalanceOptions,
} from "../src/lib/equation.js";

const BALANCE = {
  max_marks: 1,
  options: {
    type: "equation",
    mode: "balance",
    skeleton: { left: ["NH3", "O2"], right: ["NO", "H2O"] },
    accepted: [[4, 5, 4, 6]],
  },
};

test("the four coefficients the paper wants score the mark", () => {
  assert.equal(gradeBalance(BALANCE, [4, 5, 4, 6]).score, 1);
});

test("a wrong coefficient scores zero", () => {
  assert.equal(gradeBalance(BALANCE, [4, 4, 4, 6]).score, 0);
  assert.equal(gradeBalance(BALANCE, [2, 5, 2, 6]).score, 0);
});

test("a short or fractional answer is not scored as correct", () => {
  assert.equal(gradeBalance(BALANCE, [4, 5, 4]).score, 0);
  assert.equal(gradeBalance(BALANCE, [4, 2.5, 4, 6]).score, 0);
  assert.equal(gradeBalance(BALANCE, []).score, 0);
});

test("a written equation is the same equation whatever the order of its species", () => {
  const key = "2H2S + SO2 \u2192 3S + 2H2O";
  assert.equal(sameEquation("SO2 + 2H2S \u2192 3S + 2H2O", key), true);
  assert.equal(sameEquation("H2S + SO2 \u2192 S + H2O", key), false);
});

test("an equation multiplied through is still the same equation", () => {
  assert.equal(sameEquation("4H2S + 2SO2 \u2192 6S + 4H2O", "2H2S + SO2 \u2192 3S + 2H2O"), true);
  // The exact pair the parent asked for, stated on its own so it can never be lost in a refactor.
  assert.equal(sameEquation("4H2 + 2O2 \u2192 4H2O", "2H2 + O2 \u2192 2H2O"), true);
  assert.equal(sameEquation("2H2 + O2 \u2192 2H2O", "4H2 + 2O2 \u2192 4H2O"), true);
});

test("H2 + O2 \u2192 H2O2 is not the same equation as 2H2 + O2 \u2192 2H2O", () => {
  assert.equal(sameEquation("H2 + O2 \u2192 H2O2", "2H2 + O2 \u2192 2H2O"), false);
});

test("a different product is a different equation even when the atoms balance", () => {
  assert.equal(sameEquation("2H2 + O2 \u2192 2H2O", "2H2 + O2 \u2192 H2O2"), false);
});

test("arrow style and state symbols do not change the answer", () => {
  assert.equal(sameEquation("H+ + OH- = H2O", "H+ + OH\u2013 \u2192 H2O"), true);
  assert.equal(sameEquation("Cl-(aq) \u2192 Cl2(g) + e-", "Cl-(aq) \u2192 Cl2(g) + e-"), true);
});

test("a printed formula parses its atoms, brackets and charge", () => {
  assert.deepEqual(parseFormula("Fe(OH)3").elements, { Fe: 1, O: 3, H: 3 });
  assert.equal(parseFormula("Fe3+").charge, 3);
  assert.deepEqual(parseFormula("2Zn(NO3)2").elements, { Zn: 1, N: 2, O: 6 });
  assert.equal(parseFormula("2Zn(NO3)2").coef, 2);
});

test("a written equation is graded against the accepted list", () => {
  const question = {
    max_marks: 2,
    options: { type: "equation", mode: "write", accepted: ["2H2S + SO2 \u2192 3S + 2H2O"] },
  };
  assert.equal(gradeEquation(question, "SO2 + 2H2S \u2192 3S + 2H2O").score, 2);
  assert.equal(gradeEquation(question, "H2S + SO2 \u2192 S + H2O").score, 0);
  assert.equal(gradeEquation(question, "").score, 0);
});

test("a balance question with no accepted vector is refused before it is saved", () => {
  assert.equal(validateBalanceOptions({ accepted: [] }, { maxMarks: 1, blankCount: 4 }).ok, false);
  assert.equal(validateBalanceOptions({ accepted: [[4, 5, 4]] }, { maxMarks: 1, blankCount: 4 }).ok, false);
  assert.equal(validateBalanceOptions({ accepted: [[4, 5, 4, 6]] }, { maxMarks: 1, blankCount: 4 }).ok, true);
});

// The complete question is the real one printed on 0620/41 May/June 2021: the hydrated salt is
// given and the student fills the products.
const COMPLETE = {
  max_marks: 2,
  options: {
    type: "equation",
    mode: "complete",
    skeleton: {
      left: [{ formula: "Zn(NO3)2\u20226H2O", coef: 2, given: true }],
      right: [{ formula: "ZnO" }, { formula: "NO2" }, { formula: "O2" }, { formula: "H2O" }],
    },
    accepted: ["2Zn(NO3)2\u20226H2O \u2192 2ZnO + 4NO2 + O2 + 12H2O"],
  },
};

test("the filled-in products are assembled with the printed part and scored", () => {
  const right = [
    { formula: "ZnO", coef: 2 },
    { formula: "NO2", coef: 4 },
    { formula: "O2", coef: 1 },
    { formula: "H2O", coef: 12 },
  ];
  const result = gradeComplete(COMPLETE, right);
  assert.equal(result.isCorrect, true);
  assert.equal(result.score, 2);
});

test("a wrong product coefficient scores zero and keeps the assembled text for the review", () => {
  const right = [
    { formula: "ZnO", coef: 2 },
    { formula: "NO2", coef: 2 },
    { formula: "O2", coef: 1 },
    { formula: "H2O", coef: 12 },
  ];
  const result = gradeComplete(COMPLETE, right);
  assert.equal(result.score, 0);
  assert.match(result.text, /ZnO \+ 2NO2/);
});
