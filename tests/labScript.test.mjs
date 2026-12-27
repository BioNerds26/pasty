// tests/labScript.test.mjs
//
// The hook rule: before the first run a student sees the opening line only, because the whole script
// in front of the bench makes the bench optional.
//
// The language rule, set by the owner on 27 December 2026: every lab's words are English, in the
// syllabus's own terms. These tests pin that too, so a later edit cannot quietly put another
// language back into the scripts.

import test from "node:test";
import assert from "node:assert/strict";

import { DODO_EXPLANATIONS, DODO_SCRIPTS, scriptFor, visibleBeats } from "../src/lib/labScript.js";

const LABS = ["enzyme_lab", "photosynthesis_lab", "osmosis_lab", "food_tests_lab", "transpiration_lab", "respiration_lab"];
const ARABIC = /[\u0600-\u06FF]/;

test("both labs have a script with timed beats", () => {
  for (const key of LABS) {
    const s = scriptFor(key);
    assert.ok(s, `${key} has no script`);
    assert.ok(s.beats.length >= 5);
    assert.equal(s.seconds, 80);
    for (const b of s.beats) assert.match(b.at, /^\d+-\d+s$/);
  }
});

test("before the first run the student sees the opening line and nothing else", () => {
  const script = scriptFor("enzyme_lab");
  const locked = visibleBeats(script, { unlocked: false, open: false });
  assert.equal(locked.length, 1);
  assert.equal(locked[0], script.beats[0], "the opening line is the first beat, whatever its timing");
  // It has to land inside the two-second entry: the prediction tap hands over at 0 s.
  assert.match(locked[0].at, /^0-/);
});

test("after the first run the whole script is there, and the toggle can fold it away", () => {
  const script = scriptFor("enzyme_lab");
  assert.equal(visibleBeats(script, { unlocked: true, open: true }).length, script.beats.length);
  assert.equal(visibleBeats(script, { unlocked: true, open: false }).length, 0);
});

test("the toggle cannot unlock a script the run has not unlocked", () => {
  const script = scriptFor("enzyme_lab");
  assert.equal(visibleBeats(script, { unlocked: false, open: true }).length, 1);
});

test("the hook never answers its own question", () => {
  // The hook poses the question and refuses to answer it, and that is checked across the whole hook
  // rather than only its opening line: the words that would give the answer away, in English.
  const ANSWERS = [/40 ?°c/i, /denatur/i, /optimum/i, /forty/i, /loses its shape/i];
  for (const key of LABS) {
    const hook = scriptFor(key).beats.map((b) => b.line).join(" ").toLowerCase();
    for (const word of ANSWERS) {
      assert.ok(!word.test(hook), `${key}'s hook gives away the answer: ${word}`);
    }
  }
});

test("every word Dodo says is English", () => {
  // The student works in English and the paper is in English, so nothing in either book is written
  // in another script, and no beat carries a second language beside the sentence.
  const BOOKS = { hook: DODO_SCRIPTS, explanation: DODO_EXPLANATIONS };
  for (const [kind, book] of Object.entries(BOOKS)) {
    for (const lab of Object.keys(book)) {
      const { title, beats } = book[lab];
      assert.ok(!ARABIC.test(title), `${kind} ${lab}: the title is not in English`);
      for (const beat of beats) {
        assert.ok(!ARABIC.test(beat.line), `${kind} ${lab} ${beat.at}: the line is not in English`);
        assert.ok(!beat.terms, `${kind} ${lab} ${beat.at}: the line is English now, so a terms caption only repeats it`);
        assert.ok(beat.line.trim().length > 10, `${kind} ${lab} ${beat.at}: the line is empty`);
      }
    }
  }
});

test("the syllabus terms are the ones the paper prints", () => {
  const text = (book, lab) =>
    [book[lab]].flatMap((s) => [s.title, ...s.beats.map((b) => b.line)]).join(" ").toLowerCase();
  const enzyme = text(DODO_SCRIPTS, "enzyme_lab") + " " + text(DODO_EXPLANATIONS, "enzyme_lab");
  for (const term of ["active site", "denaturation", "optimum", "starch", "iodine solution"]) {
    assert.ok(enzyme.includes(term.toLowerCase()), `the enzyme script never says "${term}"`);
  }
  const photo = text(DODO_SCRIPTS, "photosynthesis_lab") + " " + text(DODO_EXPLANATIONS, "photosynthesis_lab");
  for (const term of ["limiting factor", "light", "carbon dioxide", "bubbles"]) {
    assert.ok(photo.includes(term.toLowerCase()), `the photosynthesis script never says "${term}"`);
  }
  const food = text(DODO_SCRIPTS, "food_tests_lab") + " " + text(DODO_EXPLANATIONS, "food_tests_lab");
  for (const term of ["reagent", "Benedict's solution", "iodine solution", "Biuret", "reducing sugar", "lipid", "distilled water"]) {
    assert.ok(food.includes(term.toLowerCase()), `the food tests script never says "${term}"`);
  }
  const respiration = text(DODO_SCRIPTS, "respiration_lab") + " " + text(DODO_EXPLANATIONS, "respiration_lab");
  for (const term of ["indicator", "respiration", "carbon dioxide", "control"]) {
    assert.ok(respiration.includes(term.toLowerCase()), `the respiration script never says "${term}"`);
  }
});

test("an unknown lab has no script rather than a broken one", () => {
  assert.equal(scriptFor("nope"), null);
  assert.deepEqual(visibleBeats(null), []);
  assert.ok(Object.keys(DODO_SCRIPTS).length >= 2);
});
