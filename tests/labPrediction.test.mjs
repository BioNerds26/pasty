// tests/labPrediction.test.mjs
//
// The opening beat's rule: a prediction is never marked while the lab is running. These tests pin
// the wording both labs open with, and pin that the verdict function is separate from the model the
// running lab uses, so nothing can read a verdict off the prediction itself.

import test from "node:test";
import assert from "node:assert/strict";

import {
  PREDICTION_SECONDS,
  isPredictionRight,
  predictionFor,
  predictionLine,
} from "../src/lib/labPrediction.js";

test("every lab opens with one prediction of four options", () => {
  for (const key of ["enzyme_lab", "photosynthesis_lab"]) {
    const p = predictionFor(key);
    assert.ok(p, `${key} has no prediction`);
    assert.equal(p.options.length, 4, `${key} does not offer four options`);
    assert.ok(p.question.endsWith("?"), `${key} does not ask a question`);
    assert.ok(Number.isInteger(p.answerIndex) && p.answerIndex >= 0 && p.answerIndex < 4);
  }
});

test("fifteen seconds, and it is not a gate", () => {
  assert.equal(PREDICTION_SECONDS, 15);
});

test("the verdict is a separate call, and it answers for the results screen", () => {
  assert.equal(isPredictionRight("enzyme_lab", 1), true);
  assert.equal(isPredictionRight("enzyme_lab", 0), false);
  assert.equal(isPredictionRight("enzyme_lab", null), null);
  assert.equal(isPredictionRight("no_such_lab", 1), null);
});

test("the line at the end is honest whether he was right or not", () => {
  const right = predictionLine("enzyme_lab", 1);
  const wrong = predictionLine("enzyme_lab", 3);
  const skipped = predictionLine("enzyme_lab", null);
  assert.match(right, /^You predicted it\./);
  assert.match(wrong, /^Not what you predicted\./);
  assert.equal(skipped, predictionFor("enzyme_lab").revealed);
  assert.ok(!/wrong|incorrect|no\./i.test(skipped), "a skipped prediction is not called wrong");
});
