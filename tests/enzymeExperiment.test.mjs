// tests/enzymeExperiment.test.mjs
// node --test tests/enzymeExperiment.test.mjs
//
// The enzyme lab's model: the simulated times, the readings offered on the stopwatch and the
// thermometer, the mean, the optimum and the line the graph says when the curve turns. Every number
// here is simulated; these tests pin the ones the page shows.

import test from "node:test";
import assert from "node:assert/strict";

import {
  NO_CHANGE_SECONDS,
  TEMPERATURES,
  WHAT_YOU_DO,
  WHY_IT_IS_FAIR,
  enoughForQuestion,
  meanOf,
  optimumLine,
  optimumOf,
  readingFor,
  stopwatchChoices,
  stopwatchDisplay,
  stopwatchHint,
  tableRows,
  thermometerChoices,
  thermometerHint,
} from "../src/lib/experiments.js";

const trial = (id, tempC, attempt, seconds, extra = {}) => ({
  id,
  tempC,
  attempt,
  seconds,
  noChange: seconds === null,
  ...extra,
});

test("the simulated times, and 60 °C where the iodine never clears", () => {
  assert.deepEqual(readingFor(40, 1), { seconds: 41, noChange: false });
  assert.deepEqual(readingFor(20, 1), { seconds: 74, noChange: false });
  assert.deepEqual(readingFor(10, 1), { seconds: 118, noChange: false });
  assert.deepEqual(readingFor(60, 1), { seconds: null, noChange: true });
  assert.deepEqual(readingFor(60, 4), { seconds: null, noChange: true }, "a repeat at 60 °C still never clears");
});

test("a second run at the same temperature is a close repeat", () => {
  assert.equal(readingFor(40, 2).seconds, 43);
  assert.equal(readingFor(40, 3).seconds, 44);
});

test("the stopwatch shows minutes and seconds, so 79 seconds reads 01:19", () => {
  assert.equal(stopwatchDisplay(79), "01:19");
  assert.equal(stopwatchDisplay(41), "00:41");
  assert.equal(stopwatchDisplay(118), "01:58");
});

test("reading the stopwatch is a tap: the time, the seconds alone, and the display read as one number", () => {
  const options = stopwatchChoices(79);
  assert.equal(options.length, 4);
  assert.ok(options.includes(79), "the time he read is always one of them");
  assert.ok(options.includes(19), "the seconds on their own, which is the misread students make");
  assert.ok(options.includes(119), "01:19 read as one number");
  assert.deepEqual([...options].sort((a, b) => a - b), options, "ascending, so the right one is not always in the same place");
  assert.deepEqual(stopwatchChoices(79), options, "the same time always offers the same four");
  assert.equal(new Set(options).size, 4);
  assert.equal(stopwatchChoices(41).length, 4, "a time under a minute still offers four readings");
  assert.ok(stopwatchChoices(41).includes(41));
});

test("a wrong tap on the stopwatch says what the display reads, and why", () => {
  assert.match(stopwatchHint(79, 19), /01:19/);
  assert.match(stopwatchHint(79, 19), /79 seconds/);
  assert.match(stopwatchHint(79, 19), /only the seconds/);
  assert.match(stopwatchHint(79, 119), /79 seconds/);
  assert.equal(stopwatchHint(79, 79), "", "the right tap has nothing to explain");
});

test("the thermometer is read by its lines, so the neighbours are the misreadings", () => {
  assert.deepEqual(thermometerChoices(40), [30, 40, 50, 60]);
  assert.deepEqual(thermometerChoices(10), [10, 20, 30]);
  assert.match(thermometerHint(40, 50), /40 line/);
  assert.equal(thermometerHint(40, 40), "");
});

test("the mean leaves out a reading with no number", () => {
  assert.equal(meanOf([trial("a", 40, 1, 41), trial("b", 40, 2, 43)]), 42);
  assert.equal(meanOf([trial("a", 60, 1, null)]), null, "no change has no mean");
  assert.equal(meanOf([]), null);
});

test("the table is one row per temperature, in temperature order", () => {
  const rows = tableRows([trial("c", 40, 2, 43), trial("a", 40, 1, 41), trial("d", 60, 1, null), trial("b", 10, 1, 118)]);
  assert.deepEqual(rows.map((r) => r.tempC), [10, 40, 60]);
  assert.deepEqual(rows[1].readings.map((r) => r.seconds), [41, 43], "readings come back in attempt order");
  assert.equal(rows[1].mean, 42);
  assert.equal(rows[2].mean, null);
  assert.equal(rows[2].noChange, true, "the 60 °C row is the row that never cleared");
});

test("the optimum is the temperature with the shortest time, not the last one plotted", () => {
  const trials = [
    trial("a", 10, 1, 118),
    trial("b", 20, 1, 74),
    trial("c", 30, 1, 52),
    trial("d", 40, 1, 41),
    trial("e", 50, 1, 45),
    trial("f", 60, 1, null),
  ];
  assert.equal(optimumOf(trials).tempC, 40);
  assert.equal(optimumOf([]), null);
  assert.equal(optimumOf([trial("f", 60, 1, null)]), null, "no numbers, no optimum");
});

test("when the curve turns the graph says what the peak means, in his numbers", () => {
  const trials = [trial("a", 20, 1, 74), trial("b", 40, 1, 41), trial("c", 60, 1, null)];
  const line = optimumLine(optimumOf(trials), trials);
  assert.match(line, /fastest at 40 °C/);
  assert.match(line, /41 seconds/);
  assert.match(line, /loses its shape/);
  assert.match(line, /never cleared at 60 °C/);
  assert.equal(optimumLine(null, trials), "");
});

test("the paper's question opens after one reading, not after three", () => {
  assert.equal(enoughForQuestion([]), false, "not before he has seen the bench work");
  assert.equal(enoughForQuestion([trial("a", 40, 1, 41)]), true, "one reading is enough data for it");
  assert.equal(enoughForQuestion([trial("a", 40, 1, 41), trial("b", 20, 1, 74)]), true);
});

test("the opening screen states the experiment rather than asking about it", () => {
  assert.match(WHAT_YOU_DO, /temperature of the water bath/);
  assert.match(WHAT_YOU_DO, /time it takes/);
  assert.match(WHY_IT_IS_FAIR, /stays the same/);
  assert.match(WHY_IT_IS_FAIR, /fair test/);
  assert.doesNotMatch(WHAT_YOU_DO, /\?/);
  assert.doesNotMatch(WHY_IT_IS_FAIR, /\?/);
  assert.deepEqual(TEMPERATURES, [10, 20, 30, 40, 50, 60]);
});
