// tests/osmosisLab.test.mjs
// node --test tests/osmosisLab.test.mjs
//
// The third lab's own rules: the simulation is deterministic and its repeat is close without being
// identical, the percentage change is the paper's calculation and not a different one, the isotonic
// point is read off the graph rather than asserted, and the lab is wired into the same registry,
// door, switch and ending as the other two.
//
// The numbers are Cambridge's own, from 0610/62 Feb/March 2021 Q1(d)(i), so these tests also pin
// that the simulation has not drifted away from the paper the lab ends in.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ANSWER_REVIEW,
  CONCENTRATIONS,
  OSMOSIS_CONSTANTS,
  OSMOSIS_EXPERIMENT,
  balanceChoices,
  balanceHint,
  enoughForQuestion,
  isotonicLine,
  isotonicPoint,
  massDisplay,
  percentChange,
  readingFor,
  tableRows,
} from "../src/lib/osmosis.js";
import { LAB_DOORS, doorByKey } from "../src/lib/labDoors.js";
import { LAB_REGISTRY } from "../src/lib/labRegistry.js";
import { OSMOSIS_LAB } from "../src/features/defs/osmosisLab.js";
import { predictionFor } from "../src/lib/labPrediction.js";
import { explanationFor, scriptFor } from "../src/lib/labScript.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("the six concentrations are the paper's six", () => {
  assert.deepEqual(CONCENTRATIONS, [0, 0.2, 0.4, 0.6, 0.8, 1.0]);
  assert.equal(OSMOSIS_CONSTANTS.length, 4, "the bench holds four things fixed");
});

test("every concentration has a reading, and the readings are the paper's", () => {
  const expected = {
    0: [2.13, 2.29],
    0.2: [2.05, 2.08],
    0.4: [2.52, 2.42],
    0.6: [1.68, 1.52],
    0.8: [1.56, 1.32],
    1.0: [2.51, 2.08],
  };
  for (const [concentration, [initial, final]] of Object.entries(expected)) {
    const reading = readingFor(Number(concentration), 1);
    assert.equal(reading.initial, initial, `${concentration} mol/dm3 initial mass`);
    assert.equal(reading.final, final, `${concentration} mol/dm3 final mass`);
  }
  assert.equal(readingFor(9, 1).error, true, "a concentration off the bench is an error, not a reading");
});

test("a repeat is close to the first and never identical to it", () => {
  const first = readingFor(0.4, 1);
  const second = readingFor(0.4, 2);
  const third = readingFor(0.4, 3);
  assert.equal(first.final, 2.42);
  assert.ok(Math.abs(second.final - first.final) <= 0.05, "a repeat is within the balance's own noise");
  assert.notEqual(second.final, first.final, "an identical repeat would not be a measurement");
  assert.ok(Math.abs(third.final - first.final) <= 0.05);
});

test("the percentage change is the paper's calculation, to one decimal place", () => {
  assert.equal(percentChange(2.13, 2.29), 7.5);
  assert.equal(percentChange(2.05, 2.08), 1.5);
  assert.equal(percentChange(2.52, 2.42), -4.0);
  assert.equal(percentChange(1.68, 1.52), -9.5);
  assert.equal(percentChange(1.56, 1.32), -15.4);
  assert.equal(percentChange(2.51, 2.08), -17.1);
  assert.equal(percentChange(0, 1), null, "a mass of zero has no percentage");
});

test("the table builds itself, and a mean of two readings is used", () => {
  const trials = [
    { id: "a", concentration: 0.4, attempt: 1, initial: 2.52, final: 2.42 },
    { id: "b", concentration: 0.4, attempt: 2, initial: 2.52, final: 2.43 },
    { id: "c", concentration: 0, attempt: 1, initial: 2.13, final: 2.29 },
  ];
  const rows = tableRows(trials);
  assert.equal(rows.length, 2, "one row per concentration");
  assert.equal(rows[0].concentration, 0, "in concentration order");
  assert.equal(rows[1].final, 2.43, "the mean of 2.42 and 2.43 rounds to 2.43");
  assert.equal(rows[1].change, -0.09);
  assert.equal(rows[1].percent, -3.6);
});

test("the isotonic point is read off the graph, not asserted", () => {
  const all = CONCENTRATIONS.map((c) => {
    const r = readingFor(c, 1);
    return { id: `t${c}`, concentration: c, attempt: 1, initial: r.initial, final: r.final };
  });
  const point = isotonicPoint(tableRows(all));
  // between 0.20 (+1.5%) and 0.40 (-4.0%): 0.2 + 0.2 * 1.5 / 5.5 = 0.25
  assert.ok(Math.abs(point - 0.25) < 0.01, `expected about 0.25, got ${point}`);
  assert.match(isotonicLine(point), /0\.25 mol\/dm³/);
});

test("one reading on each side of zero is enough to place the crossing", () => {
  const rows = tableRows([
    { id: "a", concentration: 0.2, attempt: 1, initial: 2.05, final: 2.08 },
    { id: "b", concentration: 0.4, attempt: 1, initial: 2.52, final: 2.42 },
  ]);
  assert.ok(Math.abs(isotonicPoint(rows) - 0.25) < 0.01);
  assert.equal(isotonicPoint([]), null, "no readings, no crossing");
});

test("reading the balance is a tap, with three plausible misreadings", () => {
  const choices = balanceChoices(2.29);
  assert.equal(choices.length, 4);
  assert.ok(choices.includes(2.29));
  assert.deepEqual([...choices].sort((a, b) => a - b), choices, "in ascending order");
  assert.equal(new Set(choices).size, 4, "no duplicate offers");
  assert.match(balanceHint(2.29, 2.19), /2\.29 g/);
  assert.equal(balanceHint(2.29, 2.29), "");
  assert.equal(massDisplay(2.29), "2.29 g");
});

test("the lab is wired into the same registry, door and ending as the other two", () => {
  const inRegistry = LAB_REGISTRY.find((lab) => lab.key === OSMOSIS_LAB.key);
  assert.ok(inRegistry, "the hub does not list osmosis");
  assert.equal(inRegistry.path, "/experiments/osmosis");
  assert.ok(inRegistry.anchor, "a lab without an anchor question is not a lab");
  const door = doorByKey(OSMOSIS_LAB.key);
  assert.ok(door, "the Paper 6 door does not list osmosis");
  assert.equal(LAB_DOORS.length, 6, "four other labs and this one");
  assert.equal(OSMOSIS_EXPERIMENT.anchor.code, "0610/62 Feb/March 2021 Q1(d)(i)");
});

test("the prediction, the hook and the explanation exist, in English", () => {
  const prediction = predictionFor(OSMOSIS_LAB.key);
  assert.ok(prediction, "no prediction");
  assert.equal(prediction.options.length, 3);
  assert.doesNotMatch(prediction.question, /[\u0600-\u06FF]/, "the question is English");
  assert.ok(scriptFor(OSMOSIS_LAB.key), "no hook");
  assert.ok(explanationFor(OSMOSIS_LAB.key), "no explanation");
  assert.equal(enoughForQuestion([]), false);
  assert.equal(enoughForQuestion([{ id: "a" }]), true);
});

test("the answers this lab writes itself are marked for review", () => {
  assert.ok(ANSWER_REVIEW.length >= 3);
  for (const item of ANSWER_REVIEW) {
    assert.equal(item.markedForReview, true, `${item.id} is presented as settled`);
    assert.ok(item.accepted.length > 0);
  }
});

test("the page mounts the two slots and the ending, and the route is guarded", () => {
  const page = read("src/pages/ExperimentOsmosis.jsx");
  assert.match(page, /<LabPrediction/, "no prediction beat");
  assert.match(page, /<DodoSlot/, "no Dodo slot");
  assert.match(page, /variant="explanation"/, "no explanation slot");
  assert.match(page, /trials\.length > 0 && !explanationDismissed/, "the explanation is not gated on a first reading");
  assert.match(page, /<LabAnswerQuestion/, "no ending");
  assert.match(page, /<OsmosisTable/, "no table");
  assert.match(page, /<PercentGraph/, "no graph");
  assert.match(page, /useFeature\(OSMOSIS_LAB\.key\)/, "the route guard does not read the switch");
  const app = read("src/App.jsx");
  assert.match(app, /path="\/experiments\/osmosis"/, "the route is not registered");
});

test("one reading does not fit, and the student decides what to do with it", () => {
  const third = readingFor(0.6, 3);
  assert.equal(third.outlier, true, "the third run at 0.60 is the reading that does not fit");
  assert.equal(third.final, 1.61);
  const trials = [
    { id: "a", concentration: 0.6, attempt: 1, initial: 1.68, final: 1.52, outlier: false },
    { id: "b", concentration: 0.6, attempt: 2, initial: 1.68, final: 1.53, outlier: false },
    { id: "c", concentration: 0.6, attempt: 3, initial: 1.68, final: 1.61, outlier: true },
  ];
  const kept = tableRows(trials)[0];
  assert.equal(kept.final, 1.55, "the outlier is in the mean until the student leaves it out");
  assert.equal(kept.hasOutlier, true);
  const without = tableRows(trials.map((t) => (t.id === "c" ? { ...t, excluded: true } : t)))[0];
  assert.equal(without.final, 1.53, "left out, the mean is the two that agree");
  // The paper's own value at 0.60 is -9.5%; leaving the bad reading out moves the student's
  // number towards it, which is the point of leaving it out.
  assert.ok(
    Math.abs(without.percent + 9.5) < Math.abs(kept.percent + 9.5),
    "leaving it out moves the percentage towards the paper's trend"
  );
});
