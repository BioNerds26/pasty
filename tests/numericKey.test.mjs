// tests/numericKey.test.mjs
// node --test tests/numericKey.test.mjs
//
// Most printed lists in the papers are not lettered: the answer is a name, a symbol, or a number.
// A key that is a number has to work everywhere a letter does, because 43 of the 55 parts in the
// first Paper 4 batch carry one. These tests hold that, and hold the three blank shapes an
// equation-completion part can have apart.

import test from "node:test";
import assert from "node:assert/strict";

import {
  BANK_KEY_LABELS,
  chipLabel,
  normalizeBankSelection,
  validateBankSelection,
} from "../src/lib/bankSelection.js";
import { resolveQuestionKind, BANK_SELECTION } from "../src/lib/questionKind.js";
import { gradeComplete, parseBlankChunks, parseEquation, parseFormula, sameEquation } from "../src/lib/equation.js";

/* ------------------------------ a numeric key ------------------------------ */

const NUMBERED = {
  type: "bank_selection",
  keyLabel: "number",
  bankHeader: "A list of gases is shown.",
  bank: [
    { key: "1", text: "ammonia", label: "ammonia" },
    { key: "2", text: "carbon dioxide", label: "carbon dioxide" },
    { key: "3", text: "sulfur dioxide", label: "sulfur dioxide" },
  ],
  accepted: ["3"],
};

test("number is a key label the card understands", () => {
  assert.ok(BANK_KEY_LABELS.includes("number"));
  const { keyLabel, bank } = normalizeBankSelection(NUMBERED);
  assert.equal(keyLabel, "number");
  assert.deepEqual(bank.map((item) => item.key), ["1", "2", "3"]);
});

test("a numbered bank shows the number on the chip, as the paper prints it", () => {
  const { bank, keyLabel } = normalizeBankSelection(NUMBERED);
  assert.equal(chipLabel(bank[2], keyLabel), "3");
  assert.equal(chipLabel(bank[0], "name"), "ammonia");
  assert.equal(chipLabel(bank[0], "letter"), "1");
});

test("a numbered bank is answerable and its key is graded", () => {
  const verdict = validateBankSelection(NUMBERED, { maxMarks: 1 });
  assert.equal(verdict.ok, true);
  assert.equal(resolveQuestionKind({ format: "written", correct_option: "3", options: NUMBERED }), BANK_SELECTION);
});

test("a numbered bank refuses a letter key, and a letter bank refuses a number", () => {
  const wrong = { ...NUMBERED, bank: [...NUMBERED.bank.slice(1), { key: "D", text: "xenon" }] };
  assert.equal(validateBankSelection(wrong, { maxMarks: 1 }).ok, false);
  const letterBank = { ...NUMBERED, keyLabel: "letter" };
  assert.equal(validateBankSelection(letterBank, { maxMarks: 1 }).ok, false);
});

/* ------------------------------ the three blank shapes ------------------------------ */

const answers = (...chunks) =>
  chunks.map((chunk) => {
    const match = /^(\d*)(.+)$/.exec(chunk);
    return { coef: match && match[1] ? Number(match[1]) : 1, formula: match ? match[2] : chunk };
  });

test("a missing species is graded with the printed parts put back", () => {
  const question = {
    max_marks: 2,
    options: {
      type: "equation",
      mode: "complete",
      skeleton: {
        left: [{ formula: "4FeCuS2", coef: 4, given: true }, { formula: "O2", coef: 13, given: true }],
        right: [{ formula: "" }, { formula: "" }, { formula: "" }],
      },
      accepted: ["4FeCuS2 + 13O2 → 2Fe2O3 + 4CuO + 8SO2"],
    },
  };
  assert.equal(gradeComplete(question, answers("2Fe2O3", "4CuO", "8SO2")).isCorrect, true);
  assert.equal(gradeComplete(question, answers("Fe2O3", "CuO", "SO2")).isCorrect, false);
});

test("a missing coefficient is its own shape, and the species stays printed", () => {
  const question = {
    max_marks: 2,
    options: {
      type: "equation",
      mode: "complete",
      skeleton: {
        left: [{ formula: "Cl–", coefBlank: true }],
        right: [{ formula: "Cl2" }, { formula: "e–", coefBlank: true }],
      },
      accepted: ["2Cl– → Cl2 + 2e–"],
    },
  };
  assert.equal(gradeComplete(question, answers("2", "Cl2", "2")).isCorrect, true);
  // One electron instead of two is a wrong half-equation, not a near miss.
  assert.equal(gradeComplete(question, answers("2", "Cl2", "1")).isCorrect, false);
  assert.equal(gradeComplete(question, answers("1", "Cl2", "2")).isCorrect, false);
});

test("a missing state symbol is graded only when the paper asks for one", () => {
  const question = {
    max_marks: 2,
    options: {
      type: "equation",
      mode: "complete",
      requireState: true,
      skeleton: {
        left: [{ formula: "CuO", stateBlank: true }, { formula: "H2SO4", stateBlank: true }],
        right: [{ formula: "CuSO4", stateBlank: true }, { formula: "H2O(l)", given: true }],
      },
      accepted: ["CuO(s) + H2SO4(aq) → CuSO4(aq) + H2O(l)"],
    },
  };
  assert.equal(gradeComplete(question, answers("s", "aq", "aq")).isCorrect, true);
  assert.equal(gradeComplete(question, answers("s", "aq", "s")).isCorrect, false);
  assert.equal(gradeComplete(question, answers("s", "l", "aq")).isCorrect, false);
});

/* ------------------------------ the parser the shapes rely on ------------------------------ */

test("a hydrate counts every water, not just the first", () => {
  assert.deepEqual(parseFormula("CuSO4•5H2O").elements, { Cu: 1, S: 1, O: 9, H: 10 });
  assert.deepEqual(parseFormula("CuSO4.5H2O").elements, { Cu: 1, S: 1, O: 9, H: 10 });
  assert.deepEqual(parseFormula("2Zn(NO3)2•6H2O").elements, { Zn: 1, N: 2, O: 12, H: 12 });
});

test("an electron keeps its coefficient, so the charge is counted", () => {
  const parsed = parseEquation("2Cl– → Cl2 + 2e–");
  assert.deepEqual(parsed.right[1], { formula: "e–", coef: 2, state: "" });
  assert.equal(sameEquation("Cl– → Cl2 + e–", "2Cl– → Cl2 + 2e–"), false);
  assert.equal(sameEquation("2Cl– → Cl2 + 2e–", "2Cl– → Cl2 + 2e–"), true);
});

/* --------------------------- a coefficient may be two digits --------------------------- */

test("a typed coefficient keeps every digit", () => {
  assert.deepEqual(parseBlankChunks("2 4 12"), [
    { coef: 2, formula: "" },
    { coef: 4, formula: "" },
    { coef: 12, formula: "" },
  ]);
  assert.deepEqual(parseBlankChunks("10 2"), [
    { coef: 10, formula: "" },
    { coef: 2, formula: "" },
  ]);
});

test("2H2O is a formula with a coefficient, not two blanks", () => {
  assert.deepEqual(parseBlankChunks("2H2O"), [{ coef: 2, formula: "H2O" }]);
  assert.deepEqual(parseBlankChunks("12H2O"), [{ coef: 12, formula: "H2O" }]);
});

test("twelve waters grade as twelve, through the same parser the card uses", () => {
  const question = {
    max_marks: 2,
    options: {
      type: "equation",
      mode: "complete",
      skeleton: {
        left: [{ formula: "Zn(NO3)2\u20226H2O", coef: 2, given: true }],
        right: [
          { formula: "ZnO", coefBlank: true },
          { formula: "NO2", coefBlank: true },
          { formula: "O2", given: true },
          { formula: "H2O", coefBlank: true },
        ],
      },
      accepted: ["2Zn(NO3)2\u20226H2O \u2192 2ZnO + 4NO2 + O2 + 12H2O"],
    },
  };
  assert.equal(gradeComplete(question, parseBlankChunks("2 4 12")).isCorrect, true);
  assert.equal(gradeComplete(question, parseBlankChunks("2 4 2")).isCorrect, false);
  assert.equal(gradeComplete(question, parseBlankChunks("10 4 12")).isCorrect, false);
});
