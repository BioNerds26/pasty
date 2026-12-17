// tests/enzymeExperiment.test.mjs
// node --test tests/enzymeExperiment.test.mjs
//
// The virtual lab's model: the fair-test check, the simulated readings, the anomaly, the mean and
// the optimum. Every number here is simulated; these tests pin the ones the page shows.

import test from "node:test";
import assert from "node:assert/strict";

import {
  FAIR_PLAN,
  holdEverythingElse,
  shortReason,
  planTempsProblem,
  stillChanging,
  anomalyAt,
  canFinish,
  fixLabel,
  fixedPlan,
  instrumentFor,
  isFairPlan,
  meanOf,
  nextTask,
  optimumOf,
  planProblems,
  readingFor,
  readingHint,
  readingIsRight,
  tableRows,
} from "../src/lib/experiments.js";

const trial = (id, tempC, attempt, seconds, extra = {}) => ({
  id,
  tempC,
  attempt,
  seconds,
  noChange: seconds === null,
  excluded: false,
  ...extra,
});

test("the fair plan is fair, and anything that changes a second thing is not", () => {
  assert.deepEqual(planProblems(FAIR_PLAN), []);
  assert.equal(isFairPlan(FAIR_PLAN), true);

  // temperature is changed on purpose, pH was left out of the constants, so both change
  const leftPhOut = planProblems({ ...FAIR_PLAN, constant: ["starch", "enzyme", "volume"] });
  assert.equal(leftPhOut.length, 1);
  assert.equal(leftPhOut[0].code, "two-changes");
  assert.match(leftPhOut[0].message, /temperature and pH/);
  assert.match(leftPhOut[0].message, /not a fair test/);
  assert.equal(fixLabel(leftPhOut), "Keep pH the same and retry");

  // choosing a different independent variable leaves temperature changing too
  const choseStarch = planProblems({ independent: "starch", dependent: "time", constant: ["enzyme", "ph", "volume"] });
  assert.equal(choseStarch[0].code, "two-changes");
  assert.match(choseStarch[0].message, /starch concentration and temperature/);
  assert.equal(fixLabel(choseStarch), "Keep starch concentration the same and retry");

  // measuring something this bench cannot measure
  const wrongMeasure = planProblems({ ...FAIR_PLAN, dependent: "ph" });
  assert.equal(wrongMeasure[0].code, "wrong-dependent");
  assert.equal(fixLabel(wrongMeasure), "Measure the time instead and retry");

  // measuring a thing and holding it constant at the same time
  const both = planProblems({ ...FAIR_PLAN, dependent: "ph", constant: ["starch", "enzyme", "ph", "volume"] });
  assert.ok(both.some((p) => p.code === "dependent-constant"));
});

test("the retry button always puts the fair plan in place", () => {
  const fixed = fixedPlan();
  assert.deepEqual(fixed, FAIR_PLAN);
  assert.deepEqual(planProblems(fixed), []);
  assert.notEqual(fixed.constant, FAIR_PLAN.constant, "the retry gets its own list");
});

test("the simulated readings: 41, then 43, then the 79 that does not fit", () => {
  assert.deepEqual(readingFor(40, 1), { seconds: 41, noChange: false });
  assert.deepEqual(readingFor(40, 2), { seconds: 43, noChange: false });
  assert.deepEqual(readingFor(40, 3), { seconds: 79, noChange: false });
  assert.deepEqual(readingFor(20, 1), { seconds: 74, noChange: false });
  assert.deepEqual(readingFor(60, 1), { seconds: null, noChange: true });
  assert.deepEqual(readingFor(60, 2), { seconds: null, noChange: true }, "a repeat at 60 °C still never clears");
  assert.deepEqual(readingFor(60, 4), { seconds: null, noChange: true });
});

test("a new temperature asks for the thermometer, a repeat asks for the stopwatch", () => {
  assert.equal(instrumentFor(1), "thermometer");
  assert.equal(instrumentFor(2), "stopwatch");
  assert.equal(instrumentFor(3), "stopwatch");
});

test("reading the instrument: the thermometer and the stopwatch both have one right answer", () => {
  assert.equal(readingIsRight("thermometer", "40", 40), true);
  assert.equal(readingIsRight("thermometer", "41", 40), false);
  assert.equal(readingIsRight("stopwatch", "43", 43), true);
  assert.equal(readingIsRight("stopwatch", "44", 43), false, "the display reads one way only");
  assert.equal(readingIsRight("stopwatch", "", 43), false);
  // 01:19 has to be typed as 79 seconds, which is the conversion the paper asks for
  assert.equal(readingIsRight("stopwatch", "79", 79), true);
  assert.equal(readingIsRight("stopwatch", "1.19", 79), false);
  assert.match(readingHint("stopwatch", 79), /01:19/);
  assert.match(readingHint("stopwatch", 79), /1 minute and 19 seconds/);
  assert.match(readingHint("thermometer", 40), /top of the red column/);
});

test("the mean leaves out an excluded reading and a reading with no number", () => {
  const readings = [trial("a", 40, 1, 41), trial("b", 40, 2, 43)];
  assert.equal(meanOf(readings), 42);

  const withAnomaly = [...readings, trial("c", 40, 3, 79)];
  assert.equal(meanOf(withAnomaly), 54.3);

  const excluded = [...readings, trial("c", 40, 3, 79, { excluded: true })];
  assert.equal(meanOf(excluded), 42, "excluding the 79 brings the mean back to 42");

  assert.equal(meanOf([trial("d", 60, 1, null)]), null, "no change has no mean");
  assert.equal(meanOf([]), null);
});

test("the anomaly is the reading that does not fit the others at the same temperature", () => {
  const trials = [trial("a", 40, 1, 41), trial("b", 40, 2, 43), trial("c", 40, 3, 79), trial("d", 20, 1, 74)];
  const found = anomalyAt(trials);
  assert.equal(found.tempC, 40);
  assert.equal(found.reading.seconds, 79);
  assert.deepEqual(found.others.map((r) => r.seconds), [41, 43]);

  assert.equal(anomalyAt([trial("a", 40, 1, 41), trial("b", 40, 2, 43)]), null, "two readings are not enough");
  assert.equal(
    anomalyAt([trial("a", 40, 1, 41), trial("b", 40, 2, 43), trial("c", 40, 3, 79, { excluded: true })]),
    null,
    "an excluded reading is no longer an anomaly to offer"
  );
});

test("the table is one row per reading, in temperature order, with the mean of each repeat", () => {
  const rows = tableRows([
    trial("c", 40, 3, 79),
    trial("a", 40, 1, 41),
    trial("d", 60, 1, null),
    trial("b", 40, 2, 43),
    trial("e", 10, 1, 118),
  ]);
  assert.deepEqual(rows.map((r) => r.tempC), [10, 40, 60]);
  assert.deepEqual(rows[1].readings.map((r) => r.seconds), [41, 43, 79], "readings come back in attempt order");
  assert.equal(rows[1].mean, 54.3);
  assert.equal(rows[2].mean, null, "the 60 °C row has no mean to take");
});

test("the optimum is the temperature with the shortest time, not the last one plotted", () => {
  const trials = [
    trial("a", 10, 1, 118),
    trial("b", 20, 1, 74),
    trial("c", 30, 1, 52),
    trial("d", 40, 1, 41),
    trial("e", 40, 2, 43),
    trial("f", 50, 1, 45),
    trial("g", 60, 1, null),
  ];
  assert.equal(optimumOf(trials), 40);
  assert.equal(optimumOf([]), null);
  assert.equal(optimumOf([trial("g", 60, 1, null)]), null, "no numbers, no optimum");
});

test("the next step walks the student to four temperatures, 60 °C and the repeat at 40 °C", () => {
  assert.match(nextTask([]), /first trial/);
  assert.match(nextTask([trial("a", 20, 1, 74)]), /60 °C/);

  const fourTemps = [trial("a", 10, 1, 118), trial("b", 20, 1, 74), trial("c", 30, 1, 52), trial("d", 60, 1, null)];
  assert.match(nextTask(fourTemps), /Repeat 40 °C/);
  assert.equal(canFinish(fourTemps), false);

  const done = [...fourTemps, trial("e", 40, 1, 41), trial("f", 40, 2, 43), trial("g", 40, 3, 79)];
  assert.match(nextTask(done), /two questions/);
  assert.equal(canFinish(done), true);
});

test("a plan has to cover the range: four temperatures, and 60 °C among them", () => {
  assert.equal(planTempsProblem([]), "Choose at least four temperatures.");
  assert.equal(planTempsProblem([20, 30, 40]), "Choose at least four temperatures.");
  assert.equal(planTempsProblem([20, 30, 40, 50]), "Add 60 °C: the top of the bath has to be in your plan.");
  assert.equal(planTempsProblem([20, 30, 40, 60]), null);
  assert.equal(planTempsProblem([10, 20, 30, 40, 50, 60]), null);
});

test("this bench can only change the temperature, so changing anything else is not fair either", () => {
  const plan = { independent: "ph", dependent: "time", constant: ["starch", "enzyme", "volume", "temperature"] };
  const problems = planProblems(plan);
  assert.equal(problems[0].code, "wrong-independent");
  assert.match(shortReason(problems, plan), /only change the temperature/);
  assert.equal(fixLabel(problems), "Change the temperature instead and retry");
});

test("the fair plan still has no problems now that the temperatures are part of it", () => {
  assert.deepEqual(planProblems({ ...FAIR_PLAN, temps: [20, 30, 40, 60] }), []);
});

test("what is still changing is everything the plan does not hold", () => {
  assert.deepEqual(stillChanging(FAIR_PLAN), [], "the fair plan leaves nothing free");
  assert.deepEqual(
    stillChanging({ independent: "temperature", dependent: "time", constant: ["starch", "enzyme", "volume"] }),
    ["ph"]
  );
  assert.deepEqual(stillChanging({}), ["temperature", "starch", "enzyme", "ph", "volume"]);
});

test("one button holds everything that can be held", () => {
  const fixed = holdEverythingElse({ independent: "temperature", dependent: "time", constant: [] });
  assert.deepEqual(fixed.constant, ["starch", "enzyme", "ph", "volume"]);
  assert.deepEqual(stillChanging(fixed), []);
  assert.equal(fixed.independent, "temperature", "the thing he chose to change is left alone");
  assert.equal(fixed.dependent, "time");
});

test("a result that cannot be recorded gets one short sentence, not a paragraph", () => {
  const two = shortReason(planProblems({ independent: "temperature", dependent: "time", constant: ["starch", "enzyme", "volume"] }));
  assert.equal(two, "You changed temperature and pH at the same time.");
  assert.ok(two.length < 70, "short enough to read on a phone");

  const many = shortReason(planProblems({ independent: "temperature", dependent: "time", constant: [] }));
  assert.equal(many, "You changed 5 things at the same time.");

  const wrongMeasure = shortReason(
    planProblems({ independent: "temperature", dependent: "ph", constant: ["starch", "enzyme", "ph", "volume"] }),
    { dependent: "ph" }
  );
  assert.equal(wrongMeasure, "This bench measures the time, not the pH.");
  assert.equal(shortReason([]), "");
});
