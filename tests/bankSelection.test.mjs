// The bank is the real one printed on 0620/41 May/June 2023, question 1, and the key is read off
// the paper: (a) neutralisation B, (b) precipitation A, (c) ester H, (d) photosynthesis J,
// (e) fermentation G, (f) cracking D.

import test from "node:test";
import assert from "node:assert/strict";

import {
  acceptedKeys,
  chipLabel,
  gradeBankSelection,
  normalizeBankSelection,
  validateBankSelection,
} from "../src/lib/bankSelection.js";

const BANK = [
  { key: "A", text: "Fe3+ + 3OH– → Fe(OH)3" },
  { key: "B", text: "H+ + OH– → H2O" },
  { key: "C", text: "ethane + chlorine → chloroethane + hydrogen chloride" },
  { key: "D", text: "C12H26 → C8H18 + C4H8" },
  { key: "E", text: "ethene + steam → ethanol" },
  { key: "F", text: "chlorine + aqueous potassium iodide → iodine + aqueous potassium chloride" },
  { key: "G", text: "C6H12O6 → 2C2H5OH + 2CO2" },
  { key: "H", text: "ethanoic acid + ethanol → ethyl ethanoate + water" },
  { key: "I", text: "calcium carbonate → calcium oxide + carbon dioxide" },
  { key: "J", text: "6CO2 + 6H2O → C6H12O6 + 6O2" },
];

const OPTIONS = {
  type: "bank_selection",
  keyLabel: "letter",
  bankHeader: "Some symbol equations and word equations, A to J, are shown.",
  bank: BANK,
  allowReuse: true,
  shuffle: false,
};

const PART_A = { id: "q1a", max_marks: 1, correct_option: "B", options: OPTIONS };

test("the printed block normalizes to ten items and a letter key", () => {
  const bank = normalizeBankSelection(OPTIONS);
  assert.equal(bank.bank.length, 10);
  assert.equal(bank.keyLabel, "letter");
  assert.equal(bank.allowReuse, true);
  assert.equal(bank.bank[1].text, "H+ + OH– → H2O");
});

test("a correct letter scores its one mark", () => {
  const result = gradeBankSelection(PART_A, "B");
  assert.equal(result.score, 1);
  assert.equal(result.isCorrect, true);
  assert.equal(result.resolved.text, "H+ + OH– → H2O");
});

test("a wrong letter scores zero and still resolves what the student picked", () => {
  const result = gradeBankSelection(PART_A, "C");
  assert.equal(result.score, 0);
  assert.equal(result.isCorrect, false);
  assert.equal(result.resolved.key, "C");
});

test("no answer scores zero, not an error", () => {
  const result = gradeBankSelection(PART_A, null);
  assert.equal(result.score, 0);
  assert.equal(result.isCorrect, false);
});

test("a part the paper accepts two answers for credits both", () => {
  const part = { ...PART_A, options: { ...OPTIONS, accepted: ["B", "C"] } };
  assert.equal(gradeBankSelection(part, "B").score, 1);
  assert.equal(gradeBankSelection(part, "C").score, 1);
  assert.equal(gradeBankSelection(part, "A").score, 0);
  assert.deepEqual(acceptedKeys(part), ["B", "C"]);
});

test("a two-mark part is refused before it can be saved", () => {
  const verdict = validateBankSelection(OPTIONS, { maxMarks: 2 });
  assert.equal(verdict.ok, false);
  assert.match(verdict.error, /one mark/i);
});

test("a duplicate key is refused", () => {
  const options = { ...OPTIONS, bank: [BANK[0], { key: "A", text: "duplicate" }] };
  assert.equal(validateBankSelection(options, { maxMarks: 1 }).ok, false);
});

test("the real block passes validation", () => {
  assert.equal(validateBankSelection(OPTIONS, { maxMarks: 1 }).ok, true);
});

test("a name bank shows the gas name on the chip, not the letter", () => {
  const options = {
    type: "bank_selection",
    keyLabel: "name",
    bank: [
      { key: "1", text: "ammonia", label: "ammonia" },
      { key: "2", text: "carbon dioxide", label: "carbon dioxide" },
    ],
  };
  const bank = normalizeBankSelection(options);
  assert.equal(chipLabel(bank.bank[0], bank.keyLabel), "ammonia");
  assert.equal(validateBankSelection(options, { maxMarks: 1 }).ok, true);
});
