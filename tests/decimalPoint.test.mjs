// tests/decimalPoint.test.mjs
//
// A full stop between two digits is a decimal point, not punctuation. Stripping it made "14" and
// "1.4" the same answer, so a student who dropped the point was credited for a value ten times
// too big.

import test from "node:test";
import assert from "node:assert/strict";

import { isCellAnswerCorrect } from "../src/lib/completeTable.js";

const cell = (accepted) => ({ id: "v", kind: "short", accepted });

test("a missing decimal point is not the same number", () => {
  assert.equal(isCellAnswerCorrect(cell(["1.4"]), "14"), false);
  assert.equal(isCellAnswerCorrect(cell(["14"]), "1.4"), false);
  assert.equal(isCellAnswerCorrect(cell(["0.002"]), "0002"), false);
});

test("the number itself still credits, however it is typed", () => {
  assert.equal(isCellAnswerCorrect(cell(["1.4"]), "1.4"), true);
  assert.equal(isCellAnswerCorrect(cell(["1.4"]), " 1.4 "), true);
  assert.equal(isCellAnswerCorrect(cell(["1.4"]), "1.4."), true, "a trailing full stop is punctuation");
  assert.equal(isCellAnswerCorrect(cell(["0.002"]), "0.002"), true);
});

test("a decimal point does not stop ordinary punctuation handling", () => {
  assert.equal(isCellAnswerCorrect(cell(["blue."]), "blue"), true);
  assert.equal(isCellAnswerCorrect(cell(["blue"]), "Blue!"), true);
});

test("a one-digit difference in a number is still never credited", () => {
  assert.equal(isCellAnswerCorrect(cell(["1.4"]), "3.4"), false);
  assert.equal(isCellAnswerCorrect(cell(["1.4"]), "2.2"), false);
});
