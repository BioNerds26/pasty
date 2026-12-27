// tests/foodTestsLab.test.mjs
// node --test tests/foodTestsLab.test.mjs
//
// The fourth lab's own rules: every sample gives the colour the mark scheme names, a colour becomes a
// conclusion and not just a swatch, the summary is built only from the tests the student actually
// ran, and the lab is wired into the same registry, door, switch and ending as the other three.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ANSWER_REVIEW,
  FOOD_EXPERIMENT,
  SAMPLES,
  SAMPLE_TRUTH,
  TESTS,
  colourChoices,
  colourFor,
  conclusionFor,
  controlClean,
  controlComplete,
  controlCount,
  controlRan,
  enoughForQuestion,
  findingsFor,
  gridRows,
  isSettled,
  testById,
} from "../src/lib/foodTests.js";
import { LAB_DOORS, doorByKey } from "../src/lib/labDoors.js";
import { LAB_REGISTRY } from "../src/lib/labRegistry.js";
import { FOOD_LAB } from "../src/features/defs/foodTestsLab.js";
import { predictionFor } from "../src/lib/labPrediction.js";
import { explanationFor, scriptFor } from "../src/lib/labScript.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("four food samples and a water control, four tests, and each test names its reagent", () => {
  assert.equal(SAMPLES.length, 5);
  assert.deepEqual(
    SAMPLES.filter((s) => !s.control).map((s) => s.id),
    ["A", "B", "C", "D"]
  );
  assert.equal(SAMPLES.filter((s) => s.control).length, 1, "one control, and it is water");
  assert.equal(TESTS.length, 4);
  assert.deepEqual(
    TESTS.map((t) => t.nutrient).sort(),
    ["lipid", "protein", "reducing sugar", "starch"].sort()
  );
  for (const t of TESTS) {
    assert.ok(t.reagent.length > 3, `${t.id} has no reagent`);
    assert.ok(t.positive && t.negative, `${t.id} does not say what positive and negative look like`);
    assert.ok(t.method.length > 10, `${t.id} has no method line`);
    assert.ok(t.before, `${t.id} does not say what the reagent looks like before it reacts`);
  }
  assert.equal(testById("benedict").needsHeat, true, "Benedict's needs the water bath");
  assert.equal(testById("iodine").needsHeat, false);
});

test("every sample gives the mark scheme's colour for every test", () => {
  for (const sample of SAMPLES) {
    for (const t of TESTS) {
      const colour = colourFor(sample.id, t.id);
      const expected = SAMPLE_TRUTH[sample.id][t.nutrient] ? t.positive : t.negative;
      assert.equal(colour, expected, `${sample.id} with ${t.id}`);
    }
  }
  assert.equal(colourFor("Z", "iodine"), null, "an unknown sample is not a reading");
});

test("a colour becomes a conclusion, and only the two ends are settled", () => {
  assert.equal(conclusionFor("iodine", "blue-black"), "starch present");
  assert.equal(conclusionFor("iodine", "yellow-brown"), "starch not present");
  assert.equal(conclusionFor("benedict", "orange"), "reducing sugar present in a small amount");
  assert.equal(isSettled("benedict", "brick-red"), true);
  assert.equal(isSettled("benedict", "orange"), false, "a trace is not one of the two ends");
  assert.equal(conclusionFor("nope", "blue"), "");
});

test("each test offers four colours, and the truth is one of them", () => {
  for (const t of TESTS) {
    const choices = colourChoices(t.id);
    assert.equal(choices.length, 4, `${t.id} does not offer four colours`);
    assert.ok(choices.includes(t.positive), `${t.id} does not offer its positive colour`);
    assert.ok(choices.includes(t.negative), `${t.id} does not offer its negative colour`);
    assert.equal(new Set(choices).size, 4, `${t.id} offers a colour twice`);
  }
});

test("the grid carries a conclusion in every row", () => {
  const rows = gridRows([
    { id: "1", sampleId: "A", testId: "iodine", colour: "blue-black" },
    { id: "2", sampleId: "D", testId: "iodine", colour: "yellow-brown" },
  ]);
  assert.equal(rows[0].testName, "Iodine");
  assert.equal(rows[0].conclusion, "starch present");
  assert.equal(rows[1].conclusion, "starch not present");
});

test("the summary is built from the tests the student ran, not from the truth", () => {
  const onlyA = [{ id: "1", sampleId: "A", testId: "iodine", colour: "blue-black" }];
  const a = findingsFor(onlyA, "A");
  assert.equal(a.starch, true);
  assert.equal(a.tested, 1);
  const b = findingsFor(onlyA, "B");
  assert.equal(b.tested, 0, "an untested sample is not a sample with nothing in it");
  assert.equal(b.protein, false);

  const glucose = [
    { id: "1", sampleId: "C", testId: "benedict", colour: "brick-red" },
    { id: "2", sampleId: "C", testId: "biuret", colour: "blue" },
    { id: "3", sampleId: "C", testId: "ethanol", colour: "clear" },
    { id: "4", sampleId: "C", testId: "iodine", colour: "yellow-brown" },
  ];
  const c = findingsFor(glucose, "C");
  assert.equal(c.sugar, true);
  assert.equal(c.protein, false);
  assert.equal(c.lipid, false);
  assert.equal(c.starch, false);
  assert.equal(c.tested, 4);
});

test("the four food samples cover the four nutrients one each, and the control holds none", () => {
  const counts = { starch: 0, sugar: 0, protein: 0, lipid: 0 };
  const control = SAMPLE_TRUTH.E;
  assert.equal(
    [control.starch, control.sugar, control.protein, control.lipid].filter(Boolean).length,
    0,
    "the control must hold no nutrient"
  );
  for (const sample of SAMPLES.filter((s) => !s.control)) {
    const truth = SAMPLE_TRUTH[sample.id];
    const positives = Object.keys(counts).filter((key) => truth[key]);
    assert.equal(positives.length, 1, `sample ${sample.id} should hold one nutrient, holds ${positives.join("+")}`);
    counts[positives[0]] += 1;
  }
  assert.deepEqual(counts, { starch: 1, sugar: 1, protein: 1, lipid: 1 });
});

test("the grid reads down the samples, A then B then C, whatever order he tapped", () => {
  const tapped = [
    { id: "1", sampleId: "D", testId: "ethanol", colour: "milky white" },
    { id: "2", sampleId: "C", testId: "benedict", colour: "brick-red" },
    { id: "3", sampleId: "A", testId: "iodine", colour: "blue-black" },
    { id: "4", sampleId: "E", testId: "biuret", colour: "blue" },
    { id: "5", sampleId: "B", testId: "biuret", colour: "purple" },
  ];
  assert.deepEqual(
    gridRows(tapped).map((r) => r.sampleId),
    ["A", "B", "C", "D", "E"],
    "the table has to read A, B, C, D, E"
  );
  const twoOnOne = [
    { id: "1", sampleId: "B", testId: "ethanol", colour: "clear" },
    { id: "2", sampleId: "B", testId: "iodine", colour: "yellow-brown" },
  ];
  assert.deepEqual(
    gridRows(twoOnOne).map((r) => r.testId),
    ["iodine", "ethanol"],
    "inside a sample the tests follow the teaching order"
  );
});

test("the colour before is the reagent's own colour, which is the negative colour", () => {
  for (const t of TESTS) {
    assert.equal(t.before, t.negative, `${t.id}: before and negative should be the same colour`);
    assert.notEqual(t.before, t.positive, `${t.id}: before cannot be the positive colour`);
  }
  const rows = gridRows([{ id: "1", sampleId: "A", testId: "benedict", colour: "brick-red" }]);
  assert.equal(rows[0].before, "blue", "the grid must carry the before colour");
  assert.equal(rows[0].colour, "brick-red");
});

test("the control reads negative on every reagent, and its verdict waits for all four", () => {
  const water = TESTS.map((t, i) => ({ id: String(i), sampleId: "E", testId: t.id, colour: t.negative }));
  assert.equal(controlRan([]), false);
  assert.equal(controlComplete([]), false);
  const one = [water[1]];
  assert.equal(controlCount(one), 1);
  assert.equal(controlComplete(one), false, "one reagent is not the control");
  assert.equal(controlClean(one), false, "a half-run control cannot claim it held");
  assert.equal(controlRan(water), true);
  assert.equal(controlComplete(water), true);
  assert.equal(controlClean(water), true);
  const bad = [...water.slice(1), { id: "x", sampleId: "E", testId: "iodine", colour: "blue-black" }];
  assert.equal(controlComplete(bad), true);
  assert.equal(controlClean(bad), false, "a positive reading on water is not a clean control");
  for (const t of TESTS) {
    assert.equal(colourFor("E", t.id), t.negative, `water with ${t.id}`);
  }
});

test("four tests make the grid a results table", () => {
  assert.equal(enoughForQuestion([]), false);
  assert.equal(enoughForQuestion([{ id: "1" }, { id: "2" }, { id: "3" }]), false);
  assert.equal(enoughForQuestion([{ id: "1" }, { id: "2" }, { id: "3" }, { id: "4" }]), true);
});

test("the lab is wired into the registry, the door and the ending", () => {
  const inRegistry = LAB_REGISTRY.find((lab) => lab.key === FOOD_LAB.key);
  assert.ok(inRegistry, "the hub does not list the food tests");
  assert.equal(inRegistry.path, "/experiments/food-tests");
  assert.ok(inRegistry.anchor, "a lab without an anchor question is not a lab");
  assert.ok(doorByKey(FOOD_LAB.key), "the Paper 6 door does not list the food tests");
  assert.equal(LAB_DOORS.length, 6);
  assert.equal(FOOD_EXPERIMENT.anchor.code, "0610/61 May/June 2022 Q1(b)");
});

test("the prediction, the hook and the explanation exist, in English", () => {
  const prediction = predictionFor(FOOD_LAB.key);
  assert.ok(prediction);
  assert.equal(prediction.options.length, 3);
  assert.doesNotMatch(prediction.question, /[\u0600-\u06FF]/, "the question is English");
  assert.ok(scriptFor(FOOD_LAB.key));
  assert.ok(explanationFor(FOOD_LAB.key));
});

test("the answers this lab writes itself are marked for review", () => {
  assert.ok(ANSWER_REVIEW.length >= 4);
  for (const item of ANSWER_REVIEW) {
    assert.equal(item.markedForReview, true, `${item.id} is presented as settled`);
  }
});

test("the page mounts the two slots, the grid and the ending, and the route is guarded", () => {
  const page = read("src/pages/ExperimentFoodTests.jsx");
  assert.match(page, /<LabPrediction/);
  assert.match(page, /<DodoSlot/);
  assert.match(page, /variant="explanation"/);
  assert.match(page, /results\.length > 0 && !explanationDismissed/);
  assert.match(page, /<FoodTestGrid/);
  assert.match(page, /<LabAnswerQuestion/);
  assert.match(page, /useFeature\(FOOD_LAB\.key\)/);
  const app = read("src/App.jsx");
  assert.match(app, /path="\/experiments\/food-tests"/);
});

test("the language rule holds: Arabic is Dodo's, the grid and the bench are English", () => {
  const page = read("src/pages/ExperimentFoodTests.jsx");
  // No Arabic in the page itself: everything she says lives in labScript.js and labPrediction.js.
  assert.doesNotMatch(page, /[\u0600-\u06FF]/, "the page carries Arabic outside Dodo's own data");
  const grid = read("src/components/experiment/FoodTestGrid.jsx");
  assert.doesNotMatch(grid, /[\u0600-\u06FF]/, "the results grid is English");
});
