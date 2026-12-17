// Case, and the declared precision: two ways a wrong answer was paid, one way a right one was not.
import test from "node:test";
import assert from "node:assert/strict";
import { isCellAnswerCorrect, caseMatters } from "../src/lib/completeTable.js";
import { normalizeNumericOptions, isNumericValueAccepted } from "../src/lib/numericAnswer.js";

const cell = (accepted) => ({ kind: "short", accepted });
const ok = (accepted, answer) => isCellAnswerCorrect(cell(accepted), answer);

test("a homozygous genotype does not accept another genotype", () => {
  assert.equal(ok(["AA"], "AA"), true);
  assert.equal(ok(["AA"], "Aa"), false);
  assert.equal(ok(["AA"], "aa"), false);
  assert.equal(ok(["aa"], "aa"), true);
  assert.equal(ok(["aa"], "AA"), false);
});

test("aA reads as Aa, and only as Aa", () => {
  assert.equal(ok(["Aa"], "aA"), true);
  assert.equal(ok(["Aa"], "Aa"), true);
  assert.equal(ok(["Aa"], "AA"), false);
  assert.equal(ok(["Aa"], "aa"), false);
});

test("a cell listing all three genotypes accepts all three", () => {
  const all = ["AA", "Aa", "aa"];
  for (const answer of ["AA", "Aa", "aA", "aa"]) assert.equal(ok(all, answer), true, answer);
});

test("case still does not matter where the answers do not say it does", () => {
  assert.equal(caseMatters(cell(["lh"])), false);
  assert.equal(ok(["lh"], "LH"), true);
  assert.equal(ok(["LV"], "lv"), true);
  assert.equal(ok(["thermostat"], "Thermostat"), true);
});

test("a short mixed-case token is case-sensitive", () => {
  assert.equal(caseMatters(cell(["pH"])), true);
  assert.equal(ok(["pH"], "pH"), true);
  assert.equal(ok(["pH"], "ph"), false);
});

test("a row whose dp does not describe its key credits nothing by rounding", () => {
  const o = normalizeNumericOptions({ value: 0.42, dp: 0 });
  assert.equal(isNumericValueAccepted(0.42, o), true, "the exact answer is still right");
  assert.equal(isNumericValueAccepted(0.43, o), false);
  assert.equal(isNumericValueAccepted(0.1, o), false);
  assert.equal(isNumericValueAccepted(4.9, o), false);
});

test("a coherent dp still credits a more precise correct answer, and nothing else", () => {
  const o = normalizeNumericOptions({ value: 0.42, dp: 2 });
  assert.equal(isNumericValueAccepted(0.42, o), true);
  assert.equal(isNumericValueAccepted(0.4237, o), true, "the examiner rounds it to the key");
  assert.equal(isNumericValueAccepted(0.43, o), false);
  assert.equal(isNumericValueAccepted(0.4, o), false);
});

test("a coherent sf behaves the same way", () => {
  const good = normalizeNumericOptions({ value: 0.42, sf: 2 });
  assert.equal(isNumericValueAccepted(0.4237, good), true);
  assert.equal(isNumericValueAccepted(0.43, good), false);
  const contradictory = normalizeNumericOptions({ value: 1150, sf: 2 });
  assert.equal(isNumericValueAccepted(1150, contradictory), true, "exact still pays");
  assert.equal(isNumericValueAccepted(1170, contradictory), false);
});
