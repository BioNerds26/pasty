// tests/photosynthesisExperiment.test.mjs
// node --test tests/photosynthesisExperiment.test.mjs
//
// The photosynthesis lab's model: the fair-test check, the simulated bubble counts, the rate per
// minute, the anomaly, the mean and the plateau. Every number here is simulated; these tests pin
// the ones the page shows, and pin them to the paper they came from (0610/62 Oct/Nov 2020 Q2(b)).

import test from "node:test";
import assert from "node:assert/strict";

import {
  COUNT_SECONDS,
  DISTANCES,
  PHOTO_FAIR_PLAN,
  photoAnomalyAt,
  photoCanFinish,
  photoFixLabel,
  photoFixedPlan,
  photoHoldEverythingElse,
  photoInstrumentFor,
  photoMeanOf,
  photoNextTask,
  photoPlanProblems,
  photoReadingFor,
  photoReadingHint,
  photoReadingIsRight,
  photoShortReason,
  photoStillChanging,
  photoTableRows,
  plateauOf,
  planDistancesProblem,
  rateOf,
} from "../src/lib/photosynthesis.js";
import { FEATURE_DEFAULTS, FEATURE_STATE_WORDS } from "../src/lib/featureStates.js";

const trial = (id, distanceCm, attempt, bubbles, extra = {}) => ({
  id,
  distanceCm,
  attempt,
  bubbles,
  excluded: false,
  ...extra,
});

test("the fair plan is fair, and anything that changes a second thing is not", () => {
  assert.deepEqual(photoPlanProblems(PHOTO_FAIR_PLAN), []);

  // the light is changed on purpose and carbon dioxide was left out of the constants
  const leftCo2Out = photoPlanProblems({
    ...PHOTO_FAIR_PLAN,
    constant: ["temperature", "plant", "time", "lamp"],
  });
  assert.equal(leftCo2Out.length, 1);
  assert.equal(leftCo2Out[0].code, "two-changes");
  assert.match(leftCo2Out[0].message, /light intensity and carbon dioxide concentration/);
  assert.match(leftCo2Out[0].message, /not a fair test/);
  assert.equal(photoFixLabel(leftCo2Out), "Keep carbon dioxide concentration the same and retry");

  // measuring something this bench does not read
  const wrongMeasure = photoPlanProblems({ ...PHOTO_FAIR_PLAN, dependent: "volume" });
  assert.equal(wrongMeasure[0].code, "wrong-dependent");
  assert.equal(photoFixLabel(wrongMeasure), "Count the bubbles instead and retry");

  // measuring a thing and holding it constant at the same time
  const both = photoPlanProblems({
    ...PHOTO_FAIR_PLAN,
    dependent: "temperature",
    constant: ["temperature", "co2", "plant", "time", "lamp"],
  });
  assert.ok(both.some((p) => p.code === "dependent-constant"));
});

test("temperature and carbon dioxide are fair variables this bench cannot change", () => {
  const plan = {
    independent: "co2",
    dependent: "bubbles",
    constant: ["temperature", "plant", "time", "lamp"],
  };
  const problems = photoPlanProblems(plan);
  assert.equal(problems[0].code, "two-changes", "leaving the light free changes it too");
  // the fix holds the variable he picked and leaves the lamp as the one thing changing, which is
  // the first of the two taps that gets him to the fair plan
  assert.equal(photoFixLabel(problems), "Keep carbon dioxide concentration the same and retry");

  const onlyWrong = photoPlanProblems({
    independent: "temperature",
    dependent: "bubbles",
    constant: ["light", "co2", "plant", "time", "lamp"],
  });
  assert.equal(onlyWrong[0].code, "wrong-independent");
  assert.match(photoShortReason(onlyWrong, { independent: "temperature" }), /only move the lamp/);
  assert.equal(photoFixLabel(onlyWrong), "Change the light instead and retry");
});

test("the retry button always puts the fair plan in place", () => {
  const fixed = photoFixedPlan();
  assert.deepEqual(fixed, PHOTO_FAIR_PLAN);
  assert.deepEqual(photoPlanProblems(fixed), []);
  assert.notEqual(fixed.constant, PHOTO_FAIR_PLAN.constant, "the retry gets its own list");
});

test("the simulated counts are the paper's own numbers", () => {
  // 0610/62 Oct/Nov 2020 Q2(b)(ii), Table 2.1
  assert.deepEqual(photoReadingFor(80, 1), { bubbles: 312, error: false });
  assert.deepEqual(photoReadingFor(100, 1), { bubbles: 312, error: false });
  assert.deepEqual(photoReadingFor(120, 1), { bubbles: 309, error: false });
  assert.deepEqual(photoReadingFor(140, 1), { bubbles: 264, error: false });
  assert.deepEqual(photoReadingFor(180, 1), { bubbles: 96, error: false });
  assert.deepEqual(photoReadingFor(200, 1), { bubbles: 57, error: false });
});

test("a repeat is close to the first reading, and the third reading at a distance does not fit", () => {
  assert.equal(photoReadingFor(160, 1).bubbles, 162);
  assert.equal(photoReadingFor(160, 2).bubbles, 165);
  assert.equal(photoReadingFor(160, 3).bubbles, 89, "the third reading at any distance is the anomaly");
  assert.equal(photoReadingFor(160, 4).bubbles, 89, "a further repeat still sits low, and is offered again");
  // it follows the distance he chose to repeat, so any plan of four distances can be finished
  assert.equal(photoReadingFor(80, 3).bubbles, 172);
  assert.equal(photoReadingFor(200, 3).bubbles, 31);
});

test("a new distance asks for the rule, a repeat asks for the counter", () => {
  assert.equal(photoInstrumentFor(1), "rule");
  assert.equal(photoInstrumentFor(2), "counter");
  assert.equal(photoInstrumentFor(3), "counter");
});

test("reading the instruments: the rule and the counter both have one right answer", () => {
  assert.equal(photoReadingIsRight("rule", "120", 120), true);
  assert.equal(photoReadingIsRight("rule", "119", 120), false);
  assert.equal(photoReadingIsRight("counter", "309", 309), true);
  assert.equal(photoReadingIsRight("counter", "310", 309), false, "the counter reads one way only");
  assert.equal(photoReadingIsRight("counter", "", 309), false);
  assert.match(photoReadingHint("counter", 309), /309/);
  assert.match(photoReadingHint("counter", 309), /three minutes/);
  assert.match(photoReadingHint("rule", 120), /rule/);
});

test("the rate is bubbles per minute, which is the calculation the paper asks for", () => {
  assert.equal(COUNT_SECONDS, 180);
  assert.equal(rateOf(309), 103, "0610/62 Oct/Nov 2020 Q2(b)(i)");
  assert.equal(rateOf(312), 104);
  assert.equal(rateOf(57), 19);
  assert.equal(rateOf(118), 39.3, "a repeat does not always divide exactly");
  assert.equal(rateOf(null), null);
});

test("the mean leaves out an excluded reading", () => {
  const readings = [trial("a", 160, 1, 162), trial("b", 160, 2, 165)];
  assert.equal(photoMeanOf(readings), 163.5);

  const withAnomaly = [...readings, trial("c", 160, 3, 118)];
  assert.equal(photoMeanOf(withAnomaly), 148.3);

  const excluded = [...readings, trial("c", 160, 3, 118, { excluded: true })];
  assert.equal(photoMeanOf(excluded), 163.5, "excluding the 118 brings the mean back");
  assert.equal(photoMeanOf([]), null);
});

test("the anomaly is the reading that sits below the others at the same distance", () => {
  const trials = [trial("a", 160, 1, 162), trial("b", 160, 2, 165), trial("c", 160, 3, 89), trial("d", 120, 1, 309)];
  const found = photoAnomalyAt(trials);
  assert.equal(found.distanceCm, 160);
  assert.equal(found.reading.bubbles, 89);
  assert.deepEqual(found.others.map((r) => r.bubbles), [162, 165]);

  assert.equal(photoAnomalyAt([trial("a", 160, 1, 162), trial("b", 160, 2, 165)]), null, "two readings are not enough");
  assert.equal(
    photoAnomalyAt([trial("a", 160, 1, 162), trial("b", 160, 2, 165), trial("c", 160, 3, 89, { excluded: true })]),
    null,
    "an excluded reading is no longer an anomaly to offer"
  );

  // a far distance has a small count, and a fifth below it is still the reading that does not fit
  const far = [trial("a", 200, 1, 57), trial("b", 200, 2, 60), trial("c", 200, 3, 31)];
  assert.equal(photoAnomalyAt(far).reading.bubbles, 31);
});

test("the table is one row per distance, in distance order, with the rate worked out", () => {
  const rows = photoTableRows([
    trial("c", 160, 3, 89),
    trial("a", 160, 1, 162),
    trial("d", 200, 1, 57),
    trial("b", 160, 2, 165),
    trial("e", 80, 1, 312),
  ]);
  assert.deepEqual(rows.map((r) => r.distanceCm), [80, 160, 200]);
  assert.deepEqual(rows[1].readings.map((r) => r.bubbles), [162, 165, 89], "readings come back in attempt order");
  assert.equal(rows[1].mean, 138.7);
  assert.equal(rows[1].rate, 46.2);
  assert.equal(rows[0].rate, 104);
  assert.equal(rows[2].rate, 19);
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

test("a plan has to cover the range: four distances, and one close enough to reach the plateau", () => {
  assert.equal(planDistancesProblem([]), "Choose at least four distances.");
  assert.equal(planDistancesProblem([120, 140, 160]), "Choose at least four distances.");
  assert.equal(
    planDistancesProblem([120, 140, 160, 180]),
    "Add 80 cm or 100 cm: the lamp has to come close enough for the rate to stop rising."
  );
  assert.equal(planDistancesProblem([100, 140, 160, 200]), null);
  assert.equal(planDistancesProblem([80, 120, 160, 200]), null);
  assert.deepEqual(DISTANCES, [80, 100, 120, 140, 160, 180, 200], "the paper's own set of distances");
});

test("the next step walks the student to a near distance, four distances and the repeat at 160 cm", () => {
  assert.match(photoNextTask([]), /first trial/);
  assert.match(photoNextTask([trial("a", 160, 1, 162)]), /80 cm/);

  const four = [trial("a", 80, 1, 312), trial("b", 120, 1, 309), trial("c", 180, 1, 96), trial("d", 200, 1, 57)];
  assert.match(photoNextTask(four), /Repeat one of your distances/);
  assert.equal(photoCanFinish(four), false);

  const done = [...four, trial("e", 160, 1, 162), trial("f", 160, 2, 165), trial("g", 160, 3, 89)];
  assert.match(photoNextTask(done), /two questions/);
  assert.equal(photoCanFinish(done), true);
});

test("a plan that never gets close enough has no plateau, so it is not finished", () => {
  const noPlateau = [
    trial("a", 100, 1, 312),
    trial("b", 140, 1, 264),
    trial("c", 180, 1, 96),
    trial("d", 200, 1, 57),
    trial("e", 160, 1, 162),
    trial("f", 160, 2, 165),
    trial("g", 160, 3, 89),
  ];
  assert.equal(plateauOf(noPlateau), null);
  assert.match(photoNextTask(noPlateau), /run 80 cm as well/);
  assert.equal(photoCanFinish(noPlateau), false, "the plateau has to be in his own readings first");

  const withNear = [...noPlateau, trial("h", 80, 1, 312)];
  assert.ok(plateauOf(withNear), "80 cm and 100 cm come out at the same rate");
  assert.match(photoNextTask(withNear), /two questions/);
  assert.equal(photoCanFinish(withNear), true);
});

test("what is still changing is everything the plan does not hold", () => {
  assert.deepEqual(photoStillChanging(PHOTO_FAIR_PLAN), [], "the fair plan leaves nothing free");
  assert.deepEqual(
    photoStillChanging({ independent: "light", dependent: "bubbles", constant: ["temperature", "co2", "plant"] }),
    ["time", "lamp"]
  );
  assert.deepEqual(photoStillChanging({}), ["light", "temperature", "co2", "plant", "time", "lamp"]);
});

test("one button holds everything that can be held", () => {
  const fixed = photoHoldEverythingElse({ independent: "light", dependent: "bubbles", constant: [] });
  assert.deepEqual(fixed.constant, ["temperature", "co2", "plant", "time", "lamp"]);
  assert.deepEqual(photoStillChanging(fixed), []);
  assert.equal(fixed.independent, "light", "the thing he chose to change is left alone");
});

test("a result that cannot be recorded gets one short sentence, not a paragraph", () => {
  const two = photoShortReason(
    photoPlanProblems({ independent: "light", dependent: "bubbles", constant: ["temperature", "plant", "time", "lamp"] })
  );
  assert.equal(two, "You changed light intensity and carbon dioxide concentration at the same time.");
  assert.ok(two.length < 80, "short enough to read on a phone");

  const many = photoShortReason(photoPlanProblems({ independent: "light", dependent: "bubbles", constant: [] }));
  assert.equal(many, "You changed 6 things at the same time.");

  const wrongMeasure = photoShortReason(
    photoPlanProblems({ independent: "light", dependent: "indicator", constant: ["temperature", "co2", "plant", "time", "lamp"] }),
    { dependent: "indicator" }
  );
  assert.equal(wrongMeasure, "This bench counts bubbles, not the colour of hydrogencarbonate indicator.");
  assert.equal(photoShortReason([]), "");
});

test("the photosynthesis lab is a flag of its own, starting at admins only", () => {
  const flag = FEATURE_DEFAULTS.photosynthesis_lab;
  assert.ok(flag, "the second lab is in the build's own list");
  assert.equal(flag.state, "admins", "nothing goes live to students before the teacher has seen it");
  assert.match(flag.name, /photosynthesis/i);
  assert.equal(FEATURE_STATE_WORDS[flag.state], "On for you only");
  assert.equal(FEATURE_DEFAULTS.enzyme_lab.state, "admins", "the first lab is untouched");
});
