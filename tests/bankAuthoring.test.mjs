// The authoring side: what an admin pastes has to become a row the card can actually draw.
// The list in the first test is the real one printed on 0620/41 May/June 2023, question 1.

import test from "node:test";
import assert from "node:assert/strict";

import { buildBankSelectionOptions, parseBankPaste, reviewBankDraft } from "../src/lib/bankAuthoring.js";

const PASTE = `A | Fe3+ + 3OH- -> Fe(OH)3
B | H+ + OH- -> H2O
C | ethane + chlorine -> chloroethane + hydrogen chloride
D | C12H26 -> C8H18 + C4H8
E | ethene + steam -> ethanol
F | chlorine + aqueous potassium iodide -> iodine + aqueous potassium chloride
G | C6H12O6 -> 2C2H5OH + 2CO2
H | ethanoic acid + ethanol -> ethyl ethanoate + water
I | calcium carbonate -> calcium oxide + carbon dioxide
J | 6CO2 + 6H2O -> C6H12O6 + 6O2`;

test("a pasted letter list keeps the letters the paper prints", () => {
  const items = parseBankPaste(PASTE);
  assert.equal(items.length, 10);
  assert.equal(items[0].key, "A");
  assert.equal(items[9].key, "J");
  assert.match(items[1].text, /^H\+ \+ OH-/);
});

test("a bare list is keyed in order without clashing with the paper's own letters", () => {
  const items = parseBankPaste("ammonia\ncarbon dioxide\nxenon", { keyLabel: "name" });
  assert.deepEqual(items.map((item) => item.key), ["1", "2", "3"]);
  assert.equal(items[0].label, "ammonia");
});

test("a mixed paste numbers only the lines that arrived without a key", () => {
  const items = parseBankPaste("A | one\nB | two\nthree", { keyLabel: "letter" });
  assert.deepEqual(items.map((item) => item.key), ["A", "B", "C"]);
});

test("the built options carry what the card reads", () => {
  const items = parseBankPaste(PASTE);
  const options = buildBankSelectionOptions({
    header: "Some symbol equations and word equations, A to J, are shown.",
    items,
    keyLabel: "letter",
  });
  assert.equal(options.type, "bank_selection");
  assert.equal(options.bank.length, 10);
  assert.equal(options.shuffle, false);
  assert.equal(options.allowReuse, true);
  assert.equal(options.bank[2].key, "C");
});

test("a draft with a key that is not in the bank is refused before saving", () => {
  const review = reviewBankDraft({ paste: PASTE, keyLabel: "letter", correctKey: "Z" });
  assert.equal(review.ok, false);
  assert.ok(review.problems.some((problem) => problem.includes('"Z"')));
});

test("a draft with no accepted key is refused", () => {
  const review = reviewBankDraft({ paste: PASTE, keyLabel: "letter", correctKey: "" });
  assert.equal(review.ok, false);
});

test("a good draft passes and reports the key it will store", () => {
  const review = reviewBankDraft({ paste: PASTE, keyLabel: "letter", correctKey: "B" });
  assert.equal(review.ok, true);
  assert.deepEqual(review.accepted, ["B"]);
});

test("two accepted keys are both stored, for a part the paper accepts two answers for", () => {
  const review = reviewBankDraft({ paste: PASTE, keyLabel: "letter", correctKey: ["B", "C"] });
  assert.equal(review.ok, true);
  assert.deepEqual(review.accepted, ["B", "C"]);
});

test("a one-line paste is refused: a bank needs at least two items", () => {
  const review = reviewBankDraft({ paste: "A | only one", keyLabel: "letter", correctKey: "A" });
  assert.equal(review.ok, false);
});
