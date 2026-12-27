// tests/transpirationLab.test.mjs
// node --test tests/transpirationLab.test.mjs
//
// The fifth lab's own rules: the readings are the paper's own, the rate comes from a distance and a
// fixed time, a reading the student leaves out stays out of the graph and the estimate, the value at
// 15 km/h is a straight read off his own line, and the lab is wired into the same registry, door,
// switch and ending as the other four.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ANSWER_REVIEW,
  RUN_MINUTES,
  TRANSPIRATION_CONSTANTS,
  TRANSPIRATION_EXPERIMENT,
  WIND_SPEEDS,
  distanceDisplay,
  enoughForQuestion,
  estimateAt,
  estimateChoices,
  estimateLine,
  fallLine,
  fallsAtEnd,
  keptRows,
  ratePerMinute,
  readingFor,
  rulerChoices,
  rulerHint,
  tableRows,
} from "../src/lib/transpiration.js";
import { LAB_DOORS, doorByKey } from "../src/lib/labDoors.js";
import { LAB_REGISTRY } from "../src/lib/labRegistry.js";
import { TRANSPIRATION_LAB } from "../src/features/defs/transpirationLab.js";
import { predictionFor } from "../src/lib/labPrediction.js";
import { explanationFor, scriptFor } from "../src/lib/labScript.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const allReadings = () =>
  WIND_SPEEDS.map((speed, i) => ({ id: `t${i + 1}`, speed, ...readingFor(speed), excluded: false }));

test("the five readings are Cambridge's own table, not invented ones", () => {
  assert.deepEqual(WIND_SPEEDS, [0, 10, 20, 30, 50]);
  assert.deepEqual(
    WIND_SPEEDS.map((speed) => readingFor(speed).distance),
    [4.5, 13.0, 23.0, 26.5, 15.5],
    "0610/63 Oct/Nov 2023 Q2(b) Table 2.1"
  );
  assert.equal(RUN_MINUTES, 5);
  assert.equal(readingFor(17).error, true, "a wind speed the paper does not use is not a reading");
});

test("the rate is the distance over five minutes, to one decimal place", () => {
  assert.equal(ratePerMinute(4.5), 0.9);
  assert.equal(ratePerMinute(13.0), 2.6);
  assert.equal(ratePerMinute(26.5), 5.3);
  assert.equal(ratePerMinute(null), null);
  assert.equal(ratePerMinute(10, 0), null);
  assert.equal(distanceDisplay(4.5), "4.5 mm");
  assert.equal(distanceDisplay(null), "—");
});

test("the ruler offers four distances, ascending, and the truth is one of them", () => {
  for (const speed of WIND_SPEEDS) {
    const truth = readingFor(speed).distance;
    const choices = rulerChoices(truth);
    assert.equal(choices.length, 4, `${speed} km/h does not offer four distances`);
    assert.ok(choices.includes(truth), `${speed} km/h does not offer its own reading`);
    assert.equal(new Set(choices).size, 4);
    assert.deepEqual([...choices].sort((a, b) => a - b), choices, "the choices are not in order");
  }
  assert.equal(rulerHint(13.0, 13.0), "");
  assert.match(rulerHint(13.0, 12.0), /13\.0 mm/);
});

test("the table reads down the wind speeds whatever order he ran them in", () => {
  const shuffled = [allReadings()[4], allReadings()[1], allReadings()[0], allReadings()[3], allReadings()[2]];
  const rows = tableRows(shuffled);
  assert.deepEqual(rows.map((r) => r.speed), [0, 10, 20, 30, 50]);
  assert.equal(rows[3].rate, 5.3, "the table carries the rate, not only the distance");
});

test("the last reading falls, and leaving it out is the student's call", () => {
  const rows = tableRows(allReadings());
  assert.equal(fallsAtEnd(rows), true, "the pattern has to rise and then fall");
  assert.match(fallLine(rows), /15\.5 mm/);
  assert.match(fallLine(rows), /30 km\/h/);
  const leftOut = rows.map((r) => (r.speed === 50 ? { ...r, excluded: true } : r));
  assert.equal(fallsAtEnd(leftOut), false, "a reading left out is out of the pattern");
  assert.equal(fallLine(leftOut), "");
  assert.deepEqual(keptRows(leftOut).map((r) => r.speed), [0, 10, 20, 30]);
});

test("15 km/h reads off the line at 18 mm, and a reading left out does not move it", () => {
  const rows = tableRows(allReadings());
  assert.equal(estimateAt(rows, 15), 18.0);
  const choices = estimateChoices(estimateAt(rows, 15));
  assert.equal(choices.length, 3);
  assert.ok(choices.includes(18.0));
  assert.match(estimateLine(rows, 15), /18\.0 mm/);
  const leftOut = rows.map((r) => (r.speed === 50 ? { ...r, excluded: true } : r));
  assert.equal(estimateAt(leftOut, 15), 18.0, "the estimate sits between 10 and 20, not near 50");
  assert.equal(estimateAt([], 15), null);
});

test("three readings make a graph, and two do not", () => {
  assert.equal(enoughForQuestion([]), false);
  assert.equal(enoughForQuestion(allReadings().slice(0, 2)), false);
  assert.equal(enoughForQuestion(allReadings().slice(0, 3)), true);
});

test("the constants bar carries the variables the mark scheme accepts", () => {
  assert.equal(TRANSPIRATION_CONSTANTS.length, 4);
  const values = TRANSPIRATION_CONSTANTS.map((c) => c.value).join(" ");
  assert.match(values, /25 °C/);
  assert.match(values, /60%/);
  assert.match(values, /same/);
  assert.match(values, /5 min/);
});

test("the lab is wired into the registry, the door and the ending", () => {
  const inRegistry = LAB_REGISTRY.find((lab) => lab.key === TRANSPIRATION_LAB.key);
  assert.ok(inRegistry, "the hub does not list transpiration");
  assert.equal(inRegistry.path, "/experiments/transpiration");
  assert.ok(inRegistry.anchor, "a lab without an anchor question is not a lab");
  assert.ok(doorByKey(TRANSPIRATION_LAB.key), "the Paper 6 door does not list transpiration");
  assert.equal(LAB_DOORS.length, 6);
  assert.equal(TRANSPIRATION_EXPERIMENT.anchor.code, "0610/63 Oct/Nov 2023 Q2(b)");
});

test("the prediction, the hook and the explanation exist, in English", () => {
  const prediction = predictionFor(TRANSPIRATION_LAB.key);
  assert.ok(prediction);
  assert.equal(prediction.options.length, 3);
  assert.doesNotMatch(prediction.question, /[\u0600-\u06FF]/, "the question is English");
  assert.ok(scriptFor(TRANSPIRATION_LAB.key));
  assert.ok(explanationFor(TRANSPIRATION_LAB.key));
  assert.equal(scriptFor(TRANSPIRATION_LAB.key).seconds, 80);
});

test("the answers this lab writes itself are marked for review", () => {
  assert.ok(ANSWER_REVIEW.length >= 4);
  for (const item of ANSWER_REVIEW) {
    assert.equal(item.markedForReview, true, `${item.id} is presented as settled`);
  }
});

test("the page mounts the slots, the table, the graph and the ending, and the route is guarded", () => {
  const page = read("src/pages/ExperimentTranspiration.jsx");
  assert.match(page, /<LabPrediction/);
  assert.match(page, /<DodoSlot/);
  assert.match(page, /variant="explanation"/);
  assert.match(page, /readings\.length > 0 && !explanationDismissed/);
  assert.match(page, /<TranspirationTable/);
  assert.match(page, /<WindGraph/);
  assert.match(page, /<LabAnswerQuestion/);
  assert.match(page, /useFeature\(TRANSPIRATION_LAB\.key\)/);
  assert.match(read("src/App.jsx"), /path="\/experiments\/transpiration"/);
});

test("the language rule holds: Arabic is Dodo's, the bench and the graph are English", () => {
  assert.doesNotMatch(read("src/pages/ExperimentTranspiration.jsx"), /[\u0600-\u06FF]/, "the page carries Arabic outside Dodo's own data");
  assert.doesNotMatch(read("src/components/experiment/TranspirationTable.jsx"), /[\u0600-\u06FF]/, "the table is English");
  assert.doesNotMatch(read("src/components/experiment/WindGraph.jsx"), /[\u0600-\u06FF]/, "the graph is English");
});

test("the flag row exists as SQL at admins, and is not applied from here", () => {
  const sql = read("supabase/migrations/2026-12-26_transpiration-lab-flag.sql");
  assert.match(sql, /'transpiration_lab'/);
  assert.match(sql, /'admins'/);
  assert.match(sql, /on conflict \(key\) do nothing/);
});
