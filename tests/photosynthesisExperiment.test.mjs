// tests/photosynthesisExperiment.test.mjs
// node --test tests/photosynthesisExperiment.test.mjs
//
// The photosynthesis lab's model: the simulated bubble counts, the four numbers offered when the
// counter stops, the rate per minute, the table that fills itself and the plateau that appears in
// the student's own points. Every number here is simulated, and pinned to the paper it came from
// (0610/62 Oct/Nov 2020 Q2(b)).

import test from "node:test";
import assert from "node:assert/strict";

import {
  COUNT_SECONDS,
  DISTANCES,
  enoughForQuestion,
  photoCounterChoices,
  photoCounterHint,
  photoMeanOf,
  photoPlateauLine,
  photoReadingFor,
  photoTableRows,
  plateauOf,
  rateOf,
  WHAT_YOU_DO,
  WHY_IT_IS_FAIR,
} from "../src/lib/photosynthesis.js";
import { ENZYME_LAB } from "../src/features/defs/enzymeLab.js";
import { PHOTOSYNTHESIS_LAB } from "../src/features/defs/photosynthesisLab.js";
import { FEATURE_STATE_WORDS } from "../src/lib/featureStates.js";

const trial = (id, distanceCm, attempt, bubbles) => ({ id, distanceCm, attempt, bubbles });

test("the simulated counts are the paper's own numbers", () => {
  // 0610/62 Oct/Nov 2020 Q2(b)(ii), Table 2.1
  assert.equal(photoReadingFor(80, 1).bubbles, 312);
  assert.equal(photoReadingFor(100, 1).bubbles, 312);
  assert.equal(photoReadingFor(120, 1).bubbles, 309);
  assert.equal(photoReadingFor(140, 1).bubbles, 264);
  assert.equal(photoReadingFor(160, 1).bubbles, 162);
  assert.equal(photoReadingFor(180, 1).bubbles, 96);
  assert.equal(photoReadingFor(200, 1).bubbles, 57);
});

test("a second run at the same distance is a close repeat, not a different experiment", () => {
  assert.equal(photoReadingFor(160, 2).bubbles, 165);
  assert.equal(photoReadingFor(160, 3).bubbles, 166);
  assert.deepEqual(photoReadingFor(999, 1), { bubbles: null, error: true });
});

test("reading the counter is a tap: four numbers, one of them the count, in a fixed order", () => {
  const options = photoCounterChoices(312);
  assert.equal(options.length, 4, "four numbers is a tap, not a search");
  assert.ok(options.includes(312), "the count he read is always one of them");
  assert.deepEqual([...options].sort((a, b) => a - b), options, "ascending, so the right one is not always in the same place");
  assert.equal(new Set(options).size, 4, "no number is offered twice");
  assert.deepEqual(photoCounterChoices(312), options, "the same count always offers the same four");
  assert.equal(options.filter((v) => v === 312).length, 1);
});

test("the four numbers are all readable off the same display", () => {
  for (const bubbles of [312, 309, 264, 162, 96, 57]) {
    const options = photoCounterChoices(bubbles);
    assert.equal(options.length, 4, `${bubbles} offers four`);
    assert.ok(options.includes(bubbles));
    for (const value of options) {
      assert.ok(String(value).length === String(bubbles).length, `${value} has the same number of digits as ${bubbles}`);
    }
  }
});

test("a wrong tap says which digit was misread, and the fix is one tap", () => {
  assert.equal(photoCounterHint(312, 302), "The counter reads 312. You tapped 302: the second digit is 1, not 0.");
  assert.equal(photoCounterHint(312, 132), "The counter reads 312. You tapped 132: the first digit is 3, not 1.");
  assert.match(photoCounterHint(96, 69), /The counter reads 96/);
  assert.equal(photoCounterHint(312, 312), "", "the right tap has nothing to explain");
});

test("the rate is bubbles per minute, which is the calculation the paper asks for", () => {
  assert.equal(COUNT_SECONDS, 180);
  assert.equal(rateOf(309), 103, "0610/62 Oct/Nov 2020 Q2(b)(i)");
  assert.equal(rateOf(312), 104);
  assert.equal(rateOf(57), 19);
  assert.equal(rateOf(null), null);
});

test("the table is one row per distance, in distance order, with the rate worked out", () => {
  const rows = photoTableRows([trial("c", 160, 2, 165), trial("a", 160, 1, 162), trial("b", 80, 1, 312)]);
  assert.deepEqual(rows.map((r) => r.distanceCm), [80, 160]);
  assert.deepEqual(rows[1].readings.map((r) => r.bubbles), [162, 165], "readings come back in attempt order");
  assert.equal(rows[1].mean, 163.5);
  assert.equal(rows[1].rate, 54.5);
  assert.equal(rows[0].rate, 104);
  assert.equal(photoMeanOf([]), null);
});

test("the plateau is where the rate stops rising, and it has to be in his own readings", () => {
  const close = [trial("a", 80, 1, 312), trial("b", 100, 1, 312), trial("c", 120, 1, 309), trial("d", 160, 1, 162)];
  const found = plateauOf(close);
  assert.equal(found.near.distanceCm, 80);
  assert.equal(found.far.distanceCm, 100);
  assert.equal(found.near.rate, 104);
  assert.equal(found.far.rate, 104);

  const farOnly = [trial("a", 140, 1, 264), trial("b", 160, 1, 162), trial("c", 180, 1, 96), trial("d", 200, 1, 57)];
  assert.equal(plateauOf(farOnly), null, "no plateau without a near distance");
  assert.equal(plateauOf([]), null);
});

test("when the plateau appears the graph says what it means, in his numbers", () => {
  const line = photoPlateauLine(plateauOf([trial("a", 80, 1, 312), trial("b", 100, 1, 312)]));
  assert.match(line, /104 bubbles per minute/);
  assert.match(line, /80 cm/);
  assert.match(line, /100 cm/);
  assert.match(line, /no longer what limits the plant/);
  assert.match(line, /carbon dioxide|temperature/);
  assert.equal(photoPlateauLine(null), "");
});

test("the paper's question opens once he has run three trials at two distances", () => {
  assert.equal(enoughForQuestion([]), false);
  assert.equal(enoughForQuestion([trial("a", 80, 1, 312), trial("b", 80, 2, 315)]), false, "one distance is not the experiment");
  assert.equal(enoughForQuestion([trial("a", 80, 1, 312), trial("b", 100, 1, 312), trial("c", 140, 1, 264)]), true);
});

test("the opening screen states the experiment rather than asking about it", () => {
  assert.match(WHAT_YOU_DO, /changing the light/);
  assert.match(WHAT_YOU_DO, /oxygen bubbles/);
  assert.match(WHY_IT_IS_FAIR, /stays the same/);
  assert.match(WHY_IT_IS_FAIR, /fair test/);
  assert.doesNotMatch(WHAT_YOU_DO, /\?/, "no question on the opening screen");
  assert.doesNotMatch(WHY_IT_IS_FAIR, /\?/, "no question on the opening screen");
  assert.deepEqual(DISTANCES, [80, 100, 120, 140, 160, 180, 200], "the paper's own set of distances");
});

test("the photosynthesis lab is a flag of its own, starting at admins only", () => {
  const flag = PHOTOSYNTHESIS_LAB;
  assert.ok(flag && flag.__feature, "the second lab declares itself");
  assert.equal(flag.state, "admins", "nothing goes live to students before the teacher has seen it");
  assert.match(flag.name, /photosynthesis/i);
  assert.equal(FEATURE_STATE_WORDS[flag.state], "On for you only");
  assert.equal(ENZYME_LAB.state, "admins", "the first lab is untouched");
});
