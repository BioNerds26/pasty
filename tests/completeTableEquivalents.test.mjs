// A correct answer written differently must earn the mark.
//
// The reported case: 0610/61 MJ 2022 Q1(a)(vi), one mark, "state one piece of equipment that could
// be used to maintain the temperature at 40 °C". The scheme accepts "thermostatically controlled
// water-bath", "insulated jacket", "lid" and so on. A student who wrote "thermostat" was marked
// wrong, because the cell was compared by exact string with a 1-2 character typo allowance.
import test from "node:test";
import assert from "node:assert/strict";
import { isCellAnswerCorrect } from "../src/lib/completeTable.js";

const enzyme = {
  kind: "short",
  accepted: [
    "thermostatically controlled water-bath",
    "thermostatically controlled water bath",
    "thermostatic water-bath",
    "water-bath with thermostat",
    "insulation",
    "insulated jacket",
    "lid",
    "lagging",
  ],
};

const correct = [
  "thermostat",
  "a thermostat",
  "the thermostat",
  "water bath with a thermostat",
  "an insulated jacket",
  "thermostatically controlled water bath",
  "insulation",
  "lagging",
  "lid",
];
const wrong = [
  "thermometer",
  "thermistors",
  "a bunsen burner",
  "a water bath",
  "a bath",
  "water",
  "temperature",
  "the",
  "nothing",
];

for (const answer of correct) {
  test(`accepts "${answer}"`, () => {
    assert.equal(isCellAnswerCorrect(enzyme, answer), true);
  });
}
for (const answer of wrong) {
  test(`rejects "${answer}"`, () => {
    assert.equal(isCellAnswerCorrect(enzyme, answer), false);
  });
}

// A hyphen, a dash or a slash is a word break; a, an and the carry no marking meaning.
test("a hyphen written as a space is the same answer", () => {
  assert.equal(isCellAnswerCorrect({ kind: "short", accepted: ["water-bath with thermostat"] }, "water bath with a thermostat"), true);
});

// A stem may stand for a longer word only when the shorter word is the whole start of it and is
// at least eight letters, so two different words are never made equivalent.
test("a stem never stretches to a different word", () => {
  assert.equal(isCellAnswerCorrect({ kind: "short", accepted: ["thermostatically controlled water-bath"] }, "thermometer"), false);
  assert.equal(isCellAnswerCorrect({ kind: "short", accepted: ["photometer"] }, "photosynthesis"), false);
  assert.equal(isCellAnswerCorrect({ kind: "short", accepted: ["respiration"] }, "respire"), false);
});

// A choice, symbol or strict cell still takes its exact answer and nothing else.
test("strict cells are untouched", () => {
  const cell = { kind: "short", strictExact: true, accepted: ["K"] };
  assert.equal(isCellAnswerCorrect(cell, "K"), true);
  assert.equal(isCellAnswerCorrect(cell, "k"), true);
  assert.equal(isCellAnswerCorrect(cell, "the K"), false);
  const letter = { kind: "choice", accepted: ["A"] };
  assert.equal(isCellAnswerCorrect(letter, "A"), true);
  assert.equal(isCellAnswerCorrect(letter, "a"), true);
  assert.equal(isCellAnswerCorrect(letter, "an A"), false);
});
