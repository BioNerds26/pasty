// tests/labPrediction.test.mjs
//
// The opening beat's rules: one question, three options, one tap, about two seconds, never marked
// while the lab is running. These tests pin the wording both labs open with, pin that no clock
// stands in front of the tap, and pin that the verdict function is separate from the model the
// running lab uses, so nothing can read a verdict off the prediction itself.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  PREDICTION_OPTIONS,
  isPredictionRight,
  predictionFor,
  predictionLine,
} from "../src/lib/labPrediction.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const COMPONENT = read("src/components/experiment/LabPrediction.jsx");

test("every lab opens with one prediction of three options", () => {
  assert.equal(PREDICTION_OPTIONS, 3);
  for (const key of ["enzyme_lab", "photosynthesis_lab", "osmosis_lab", "food_tests_lab", "transpiration_lab", "respiration_lab"]) {
    const p = predictionFor(key);
    assert.ok(p, `${key} has no prediction`);
    assert.equal(p.options.length, PREDICTION_OPTIONS, `${key} does not offer three options`);
    assert.ok(p.question.includes("؟"), `${key} does not ask a question`);
    assert.ok(Number.isInteger(p.answerIndex) && p.answerIndex >= 0 && p.answerIndex < PREDICTION_OPTIONS);
  }
});

test("the opening beat is a tap, not a countdown", () => {
  // The owner rejected the fifteen-second clock: the whole beat is one tap, about two seconds.
  assert.doesNotMatch(COMPONENT, /setInterval|setTimeout/, "a clock in front of a single tap is the thing he rejected");
  assert.doesNotMatch(COMPONENT, /PREDICTION_SECONDS/, "no countdown constant");
  assert.match(COMPONENT, /finish\(index\)/, "the tap advances the lab");
  assert.match(COMPONENT, /finish\(null\)/, "a student who does not want to guess has a way past it");
});

test("the prediction speaks in Dodo's voice: Egyptian Arabic with the English term", () => {
  for (const key of ["enzyme_lab", "photosynthesis_lab", "osmosis_lab", "food_tests_lab", "transpiration_lab", "respiration_lab"]) {
    const p = predictionFor(key);
    assert.match(p.question, /[\u0600-\u06FF]/, `${key}'s question is not in Arabic`);
    assert.match(p.options.join(" "), /[\u0600-\u06FF]/, `${key}'s options are not in Arabic`);
    assert.ok(!/^[A-Za-z ,.?'-]+$/.test(p.options.join(" ")), `${key}'s options are plain English`);
  }
  assert.match(predictionFor("enzyme_lab").question, /الستارتش|الإنزايم/, "the term is the word she would say");
});

test("the verdict is a separate call, and it answers for the results screen", () => {
  assert.equal(isPredictionRight("enzyme_lab", 1), true);
  assert.equal(isPredictionRight("enzyme_lab", 0), false);
  assert.equal(isPredictionRight("enzyme_lab", null), null);
  assert.equal(isPredictionRight("no_such_lab", 1), null);
});

test("the line at the end is honest whether he was right or not", () => {
  const right = predictionLine("enzyme_lab", 1);
  const wrong = predictionLine("enzyme_lab", 2);
  const skipped = predictionLine("enzyme_lab", null);
  assert.match(right, /^توقعك كان صح\./);
  assert.match(wrong, /^توقعك مكانش كده\./);
  assert.equal(skipped, predictionFor("enzyme_lab").revealed);
  assert.ok(!/غلط|مش صح/.test(skipped), "a skipped prediction is not called wrong");
});
