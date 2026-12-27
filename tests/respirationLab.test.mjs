// tests/respirationLab.test.mjs
// node --test tests/respirationLab.test.mjs
//
// The sixth lab's own rules: the indicator moves one way as carbon dioxide builds, the boiled tube
// stays purple and is what makes the living tube mean anything, the table reads down the clock, and
// the lab is wired into the same registry, door, switch and ending as the other five.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ANSWER_REVIEW,
  INDICATOR,
  RESPIRATION_EXPERIMENT,
  TIMES,
  TUBES,
  colourChoices,
  colourFor,
  conclusionFor,
  controlClean,
  controlLine,
  enoughForQuestion,
  tableRows,
} from "../src/lib/respiration.js";
import { LAB_DOORS, doorByKey } from "../src/lib/labDoors.js";
import { LAB_REGISTRY } from "../src/lib/labRegistry.js";
import { RESPIRATION_LAB } from "../src/features/defs/respirationLab.js";
import { predictionFor } from "../src/lib/labPrediction.js";
import { explanationFor, scriptFor } from "../src/lib/labScript.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const allRows = () => TIMES.map((minute, i) => ({ id: `r${i}`, minute }));

test("two tubes, four times, and one of the tubes is the control", () => {
  assert.equal(TUBES.length, 2);
  assert.equal(TUBES.filter((t) => t.control).length, 1);
  assert.equal(TUBES.find((t) => t.control).id, "B", "the boiled seeds are the control");
  assert.deepEqual(TIMES, [0, 10, 20, 30]);
  assert.deepEqual(INDICATOR, ["purple", "red", "orange", "yellow"]);
});

test("the living tube walks towards yellow and the boiled tube never moves", () => {
  assert.deepEqual(TIMES.map((m) => colourFor("A", m)), ["purple", "red", "orange", "yellow"]);
  assert.deepEqual(TIMES.map((m) => colourFor("B", m)), ["purple", "purple", "purple", "purple"]);
  assert.equal(colourFor("Z", 10), null, "a tube that is not on the bench is not a reading");
  assert.equal(colourFor("A", 7), null, "a time the lab does not look at is not a reading");
});

test("a colour becomes a meaning, and only the ends are settled", () => {
  assert.equal(conclusionFor("B", 20), "no carbon dioxide released yet");
  assert.equal(conclusionFor("A", 10), "carbon dioxide being released");
  assert.equal(conclusionFor("A", 30), "carbon dioxide released");
  assert.equal(conclusionFor("A", 7), "");
});

test("each reading offers three colours and the truth is one of them", () => {
  for (const minute of TIMES) {
    const choices = colourChoices("A", minute);
    assert.equal(choices.length, 3, `${minute} min does not offer three colours`);
    assert.ok(choices.includes(colourFor("A", minute)));
    assert.equal(new Set(choices).size, 3);
  }
});

test("the table reads down the clock whatever order he looked in", () => {
  const shuffled = [allRows()[3], allRows()[1], allRows()[0], allRows()[2]];
  const rows = tableRows(shuffled);
  assert.deepEqual(rows.map((r) => r.minute), [0, 10, 20, 30]);
  assert.equal(rows[0].colourA, "purple");
  assert.equal(rows[3].conclusionA, "carbon dioxide released");
});

test("the control is what makes the colour mean something", () => {
  assert.equal(controlClean([]), false);
  assert.equal(controlClean(allRows()), true);
  assert.match(controlLine(allRows()), /stayed purple/);
  assert.equal(controlLine([]), "");
});

test("two looks make a change, one does not", () => {
  assert.equal(enoughForQuestion([]), false);
  assert.equal(enoughForQuestion(allRows().slice(0, 1)), false);
  assert.equal(enoughForQuestion(allRows().slice(0, 2)), true);
});

test("the lab is wired into the registry, the door and the ending", () => {
  const inRegistry = LAB_REGISTRY.find((lab) => lab.key === RESPIRATION_LAB.key);
  assert.ok(inRegistry, "the hub does not list respiration");
  assert.equal(inRegistry.path, "/experiments/respiration");
  assert.ok(doorByKey(RESPIRATION_LAB.key), "the Paper 6 door does not list respiration");
  assert.equal(LAB_DOORS.length, 6);
  assert.equal(RESPIRATION_EXPERIMENT.anchor.questionId, null, "the row id is not invented");
});

test("the prediction, the hook and the explanation exist, in English", () => {
  const prediction = predictionFor(RESPIRATION_LAB.key);
  assert.ok(prediction);
  assert.equal(prediction.options.length, 3);
  assert.doesNotMatch(prediction.question, /[\u0600-\u06FF]/, "the question is English");
  assert.equal(scriptFor(RESPIRATION_LAB.key).seconds, 80);
  assert.ok(explanationFor(RESPIRATION_LAB.key));
});

test("the answers this lab writes itself are marked for review", () => {
  assert.ok(ANSWER_REVIEW.length >= 4);
  for (const item of ANSWER_REVIEW) assert.equal(item.markedForReview, true, `${item.id} is presented as settled`);
});

test("the page mounts the slots, the table and the ending, and the route is guarded", () => {
  const page = read("src/pages/ExperimentRespiration.jsx");
  assert.match(page, /<LabPrediction/);
  assert.match(page, /<DodoSlot/);
  assert.match(page, /variant="explanation"/);
  assert.match(page, /<RespirationTable/);
  assert.match(page, /<LabAnswerQuestion/);
  assert.match(page, /useFeature\(RESPIRATION_LAB\.key\)/);
  assert.match(read("src/App.jsx"), /path="\/experiments\/respiration"/);
});

test("the language rule holds: Arabic is Dodo's, the bench and the table are English", () => {
  assert.doesNotMatch(read("src/pages/ExperimentRespiration.jsx"), /[\u0600-\u06FF]/, "the page carries Arabic outside Dodo's own data");
  assert.doesNotMatch(read("src/components/experiment/RespirationTable.jsx"), /[\u0600-\u06FF]/, "the table is English");
  assert.doesNotMatch(read("src/components/experiment/RespirationBench.jsx"), /[\u0600-\u06FF]/, "the bench is English");
});

test("the flag row exists as SQL at admins, and is not applied from here", () => {
  const sql = read("supabase/migrations/2026-12-26_respiration-lab-flag.sql");
  assert.match(sql, /'respiration_lab'/);
  assert.match(sql, /'admins'/);
});
