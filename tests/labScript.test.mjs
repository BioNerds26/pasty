// tests/labScript.test.mjs
//
// The hook rule: before the first run a student sees the opening line only, because the whole script
// in front of the bench makes the bench optional.

import test from "node:test";
import assert from "node:assert/strict";

import { DODO_EXPLANATIONS, DODO_SCRIPTS, scriptFor, visibleBeats } from "../src/lib/labScript.js";

test("both labs have a script with timed beats", () => {
  for (const key of ["enzyme_lab", "photosynthesis_lab", "osmosis_lab", "food_tests_lab", "transpiration_lab", "respiration_lab"]) {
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
  // The hook is in Dodo's voice: Egyptian Arabic, English for the scientific term. So the words that
  // would give the answer away are checked in both languages, and across the whole hook rather than
  // only its opening line.
  const ANSWERS = [
    /40 ?\u00b0c/,
    /denatur/,
    /\u0623\u0648\u0628\u062a\u064a\u0645\u0645/, // optimum
    /\u062f\u064a\u0646\u0627\u062a\u0634/, // denature
    /\u0623\u0631\u0628\u0639\u064a\u0646/, // forty
    /\u0628\u064a\u0641\u0642\u062f \u0634\u0643\u0644\u0647/, // loses its shape
  ];
  for (const key of ["enzyme_lab", "photosynthesis_lab", "osmosis_lab", "food_tests_lab", "transpiration_lab", "respiration_lab"]) {
    const hook = scriptFor(key).beats.map((b) => b.line).join(" ").toLowerCase();
    for (const word of ANSWERS) {
      assert.ok(!word.test(hook), `${key}'s hook gives away the answer: ${word}`);
    }
  }
});

test("a term the paper writes in Latin is printed in Latin, even where she says it in Arabic", () => {
  // He has to recognise the written form in the exam, and the mark schemes write these terms in
  // Latin letters. So a beat that says one of them out loud carries the Latin terms beside it, and
  // those terms are kept out of the Arabic sentence, where mixing the two scripts makes the browser
  // reorder the line.
  const TRANSLITERATIONS = [
    "الأكتيف سايت",
    "ديناتش",
    "أوبتيمم",
    "ستارتش",
    "إيدين سوليوشن",
    "تيمبراتشر",
    "ووتر باث",
    "ستوب واتش",
    "تيست تيوب",
    "لامب",
    "لايت",
    "بابلز",
    "بوند ويد",
    "فوتوسينثيسيس",
    "ليميتينج",
    "كاربون دايوكسايد",
    "الإنزايم",
    "نشا",
    "بروتين",
    "دهون",
    "بينيديكت",
    "بيوريت",
    "إيثانول",
    "مستحلب",
  ];
  const BOOKS = { hook: DODO_SCRIPTS, explanation: DODO_EXPLANATIONS };
  for (const [kind, book] of Object.entries(BOOKS)) {
    for (const lab of Object.keys(book)) {
      for (const beat of book[lab].beats) {
        const spoken = TRANSLITERATIONS.some((term) => beat.line.includes(term));
        if (!spoken) continue;
        assert.ok(beat.terms?.length, `${kind} ${lab} ${beat.at}: a beat with a technical term needs its Latin terms`);
        for (const term of beat.terms) {
          assert.match(term, /^[A-Za-z][A-Za-z0-9 °'-]*$/, `${kind} ${lab} ${beat.at}: "${term}" is not a Latin term`);
        }
        for (const term of TRANSLITERATIONS) {
          assert.ok(
            !beat.line.includes(term) || beat.terms.some((t) => !/[\u0600-\u06FF]/.test(t)),
            `${kind} ${lab} ${beat.at}: the terms are not printed for ${term}`
          );
        }
      }
    }
  }
});

test("the Latin terms are the ones the mark scheme prints", () => {
  const all = [...DODO_SCRIPTS.enzyme_lab.beats, ...DODO_EXPLANATIONS.enzyme_lab.beats]
    .flatMap((b) => b.terms ?? []);
  for (const term of ["active site", "denaturation", "optimum", "starch", "iodine solution"]) {
    assert.ok(all.includes(term), `the enzyme script never prints "${term}"`);
  }
  const photo = [...DODO_SCRIPTS.photosynthesis_lab.beats, ...DODO_EXPLANATIONS.photosynthesis_lab.beats]
    .flatMap((b) => b.terms ?? []);
  for (const term of ["limiting factor", "light", "carbon dioxide", "bubbles"]) {
    assert.ok(photo.includes(term), `the photosynthesis script never prints "${term}"`);
  }
});

test("an unknown lab has no script rather than a broken one", () => {
  assert.equal(scriptFor("nope"), null);
  assert.deepEqual(visibleBeats(null), []);
  assert.ok(Object.keys(DODO_SCRIPTS).length >= 2);
});
