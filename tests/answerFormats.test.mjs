// tests/answerFormats.test.mjs
// node --test tests/answerFormats.test.mjs
//
// Reference cases are taken from published Cambridge 0610 mark schemes:
//   distinct_answers  0610/31 May/June 2026 Q1(d), mark scheme p.8
//   numeric           0610/31 May/June 2026 Q8(b)(ii), mark scheme p.12
//                     0610/41 May/June 2024 Q6(a)(i), mark scheme p.14 (stays written)
//   comparison        0610/41 May/June 2024 Q1(c), mark scheme p.5

import test from "node:test";
import assert from "node:assert/strict";

import {
  gradeDistinctAnswers,
  hasAnyDistinctEntry,
  slotCount,
} from "../src/lib/distinctAnswers.js";
import {
  gradeNumericAnswer,
  hasAnyNumericEntry,
  normalizeUnit,
  parseNumericInput,
} from "../src/lib/numericAnswer.js";
import {
  gradeComparison,
  hasAnyComparisonEntry,
} from "../src/lib/comparisonPairs.js";

// Existing graders, copied verbatim from the base commit. These are here only to
// prove the new files did not change how the live formats score.
import { gradeMatching } from "../src/lib/matching.js";
import { gradeTickTable } from "../src/lib/tickTable.js";
import { gradeCompleteTable } from "../src/lib/completeTable.js";

/* ------------------------------------------------------------------ */
/* distinct_answers: 0610/31 M/J 2026 Q1(d)                            */
/* ------------------------------------------------------------------ */

const q1d = {
  id: "0610_s26_31_q1_d",
  format: "distinct_answers",
  max_marks: 2,
  stem:
    "State the names of two vertebrate groups, other than amphibians and reptiles.",
  options: {
    items: [
      { id: "birds", accepted: ["birds", "bird", "aves"], displayAnswer: "birds" },
      { id: "mammals", accepted: ["mammals", "mammal", "mammalia"], displayAnswer: "mammals" },
      { id: "fish", accepted: ["fish", "bony fish"], displayAnswer: "fish" },
    ],
    slots: 2,
    excluded: ["amphibians", "reptiles"],
    proseSplit: true,
  },
};

test("Q1(d): two different groups in either order earn 2", () => {
  assert.equal(gradeDistinctAnswers(q1d, { 1: "birds", 2: "mammals" }).score, 2);
  assert.equal(gradeDistinctAnswers(q1d, { 1: "mammals", 2: "birds" }).score, 2);
  assert.equal(gradeDistinctAnswers(q1d, { 1: "fish", 2: "birds" }).score, 2);
});

test("Q1(d): the same group twice earns 1, not 2", () => {
  const r = gradeDistinctAnswers(q1d, { 1: "birds", 2: "birds" });
  assert.equal(r.score, 1);
  assert.equal(r.isCorrect, false);
  assert.deepEqual(r.duplicates.map((d) => d.id), ["birds"]);
});

test("Q1(d): the groups the stem rules out earn nothing", () => {
  const r = gradeDistinctAnswers(q1d, { 1: "amphibians", 2: "reptiles" });
  assert.equal(r.score, 0);
  assert.deepEqual(r.excludedFound.sort(), ["amphibians", "reptiles"]);
});

test("Q1(d): one ruled-out group still leaves room for one mark", () => {
  assert.equal(gradeDistinctAnswers(q1d, { 1: "amphibians", 2: "fish" }).score, 1);
});

test("Q1(d): both groups written in one box still count, per the list rule", () => {
  const r = gradeDistinctAnswers(q1d, { 1: "birds and mammals", 2: "" });
  assert.equal(r.score, 2);
  assert.equal(r.isCorrect, true);
});

test("Q1(d): singular, capital letters and accepted synonyms all count", () => {
  assert.equal(gradeDistinctAnswers(q1d, { 1: "bird", 2: "mammal" }).score, 2);
  assert.equal(gradeDistinctAnswers(q1d, { 1: "BIRDS", 2: "Fish" }).score, 2);
  assert.equal(gradeDistinctAnswers(q1d, { 1: "aves", 2: "bony fish" }).score, 2);
});

test("Q1(d): an empty answer scores 0 and does not throw", () => {
  const r = gradeDistinctAnswers(q1d, { 1: "", 2: "" });
  assert.equal(r.score, 0);
  assert.equal(r.maxMarks, 2);
  assert.equal(hasAnyDistinctEntry({ 1: "", 2: "" }), false);
});

test("Q1(d): one-letter typos are tolerated in whole-box mode, not in prose mode", () => {
  const strict = { ...q1d, options: { ...q1d.options, proseSplit: false } };
  assert.equal(gradeDistinctAnswers(strict, { 1: "mammels", 2: "birds" }).score, 2);
  assert.equal(gradeDistinctAnswers(q1d, { 1: "mammels", 2: "birds" }).score, 1);
});

test("Q1(d): never more than max_marks even when every item is named", () => {
  const r = gradeDistinctAnswers(q1d, { 1: "birds mammals fish", 2: "" });
  assert.equal(r.score, 2);
  assert.equal(r.credited.length, 3);
});

test("Q1(d): three slots with two marks still caps at 2", () => {
  const q = { ...q1d, options: { ...q1d.options, slots: 3 } };
  assert.equal(slotCount(q), 3);
  assert.equal(gradeDistinctAnswers(q, { 1: "birds", 2: "mammals", 3: "fish" }).score, 2);
});

/* ------------------------------------------------------------------ */
/* numeric: 0610/31 M/J 2026 Q8(b)(ii) and 0610/41 M/J 2024 Q6(a)(i)   */
/* ------------------------------------------------------------------ */

const q8bii = {
  id: "0610_s26_31_q8_bii",
  format: "numeric",
  max_marks: 2,
  options: {
    value: 1150,
    unit: "%",
    unitAccepted: ["%", "percent", "per cent"],
    valueMarks: 2,
    unitMarks: 0,
    sf: 3,
    workingMarks: 0,
    displayAnswer: "1150 (%)",
  },
};

test("Q8(b)(ii): the answer alone earns both marks, as the mark scheme says", () => {
  for (const typed of ["1150", "1,150", "1 150", "1150%", "1.15e3", " 1150 "]) {
    const r = gradeNumericAnswer(q8bii, { value: typed });
    assert.equal(r.score, 2, `typed ${JSON.stringify(typed)}`);
    assert.equal(r.isCorrect, true);
  }
});

test("Q8(b)(ii): a wrong number earns nothing", () => {
  assert.equal(gradeNumericAnswer(q8bii, { value: "115" }).score, 0);
  assert.equal(gradeNumericAnswer(q8bii, { value: "" }).score, 0);
  assert.equal(gradeNumericAnswer(q8bii, { value: "about 1150" }).score, 0);
  assert.equal(hasAnyNumericEntry({ value: "" }), false);
});

test("Q8(b)(ii): the accepted rounding comes from the mark scheme's own answer", () => {
  // 1150 to 3 s.f. accepts anything that rounds to 1150 at 3 s.f.
  assert.equal(gradeNumericAnswer(q8bii, { value: "1152" }).score, 2);
  assert.equal(gradeNumericAnswer(q8bii, { value: "1149" }).score, 2);
  assert.equal(gradeNumericAnswer(q8bii, { value: "1000" }).score, 0);
});

const unitQ = {
  id: "unit-demo",
  format: "numeric",
  max_marks: 2,
  options: {
    value: 24,
    unit: "cm3",
    unitAccepted: ["cm3", "cm\u00b3", "cm^3"],
    valueMarks: 1,
    unitMarks: 1,
  },
};

test("numeric: the unit is marked separately from the number", () => {
  assert.equal(gradeNumericAnswer(unitQ, { value: "24", unit: "cm\u00b3" }).score, 2);
  assert.equal(gradeNumericAnswer(unitQ, { value: "24", unit: "cm3" }).score, 2);
  assert.equal(gradeNumericAnswer(unitQ, { value: "24", unit: "CM^3" }).score, 2);
  const noUnit = gradeNumericAnswer(unitQ, { value: "24", unit: "" });
  assert.equal(noUnit.score, 1);
  assert.equal(noUnit.unitOk, false);
  assert.equal(gradeNumericAnswer(unitQ, { value: "24", unit: "cm" }).score, 1);
  assert.equal(gradeNumericAnswer(unitQ, { value: "42", unit: "cm3" }).score, 1);
});

test("numeric: tolerance and accepted ranges from the mark scheme", () => {
  const tol = {
    max_marks: 1,
    options: { value: 0.32, tolerance: 0.01, valueMarks: 1 },
  };
  assert.equal(gradeNumericAnswer(tol, { value: "0.325" }).score, 1);
  assert.equal(gradeNumericAnswer(tol, { value: "0.34" }).score, 0);

  const range = { max_marks: 1, options: { min: 4.5, max: 5.5, valueMarks: 1 } };
  assert.equal(gradeNumericAnswer(range, { value: "5.2" }).score, 1);
  assert.equal(gradeNumericAnswer(range, { value: "5.6" }).score, 0);
});

test("numeric: decimal-place rounding is honoured", () => {
  const dp = { max_marks: 1, options: { value: 3.1, dp: 1, valueMarks: 1 } };
  assert.equal(gradeNumericAnswer(dp, { value: "3.14" }).score, 1);
  assert.equal(gradeNumericAnswer(dp, { value: "3.2" }).score, 0);
});

test("numeric: method marks are never auto-awarded (0610/41 M/J 2024 6(a)(i))", () => {
  const method = {
    id: "0610_s24_41_q6_ai",
    format: "numeric",
    max_marks: 3,
    options: {
      value: -64,
      unit: "%",
      valueMarks: 1,
      unitMarks: 0,
      workingMarks: 2,
      displayAnswer: "- 64 (%)",
    },
  };
  const right = gradeNumericAnswer(method, { value: "-64" });
  assert.equal(right.score, 1);
  assert.equal(right.autoMax, 1);
  assert.equal(right.answerComplete, true);
  assert.equal(right.isCorrect, false, "2 process marks still have to be self-marked");
  assert.equal(right.methodMarksToSelfMark, 2);
  assert.equal(gradeNumericAnswer(method, { value: "64" }).score, 0, "sign matters");
});

test("numeric: parsing and unit normalisation helpers", () => {
  assert.equal(parseNumericInput("\u221264"), -64);
  assert.equal(parseNumericInput("2.5e3"), 2500);
  assert.equal(parseNumericInput("abc"), null);
  assert.equal(parseNumericInput(""), null);
  assert.equal(normalizeUnit("per cent"), "%");
  assert.equal(normalizeUnit("cm cubed"), "cm3");
  assert.equal(normalizeUnit("cm\u00b3"), "cm3");
});

/* ------------------------------------------------------------------ */
/* comparison: 0610/41 M/J 2024 Q1(c)                                  */
/* ------------------------------------------------------------------ */

const q1c = {
  id: "0610_s24_41_q1_c",
  format: "comparison",
  max_marks: 4,
  options: {
    leftLabel: "fish",
    rightLabel: "amphibian",
    groups: [
      {
        id: "similarities",
        label: "Similarities",
        mode: "single",
        cap: 3,
        rows: 3,
        items: [
          { id: "heart", accepted: ["both have a heart", "both have one ventricle"] },
          { id: "valves", accepted: ["both have valves"] },
          { id: "flow", accepted: ["blood flows through atrium and then ventricle"] },
        ],
      },
      {
        id: "differences",
        label: "Differences",
        mode: "pair",
        cap: 3,
        rows: 3,
        items: [
          {
            id: "circuit",
            left: ["single circulatory system", "blood flows through the heart once"],
            right: ["double circulatory system", "blood flows through the heart twice"],
            displayAnswer: "fish: single circulation, amphibian: double circulation",
          },
          {
            id: "chambers",
            left: ["2-chambered heart", "two chambers"],
            right: ["3-chambered heart", "three chambers"],
          },
        ],
      },
    ],
  },
};

test("Q1(c): four marks from similarities plus differences", () => {
  const r = gradeComparison(q1c, {
    similarities: ["both have a heart", "both have valves"],
    differences: [
      { left: "single circulatory system", right: "double circulatory system" },
      { left: "2-chambered heart", right: "3-chambered heart" },
    ],
  });
  assert.equal(r.score, 4);
  assert.equal(r.isCorrect, true);
});

test("Q1(c): a half comparison earns nothing for that row", () => {
  const r = gradeComparison(q1c, {
    similarities: [],
    differences: [
      { left: "single circulatory system", right: "" },
      { left: "2-chambered heart", right: "" },
    ],
  });
  assert.equal(r.score, 0);
});

test("Q1(c): the comparison stated the wrong way round earns nothing", () => {
  const r = gradeComparison(q1c, {
    similarities: [],
    differences: [{ left: "double circulatory system", right: "single circulatory system" }],
  });
  assert.equal(r.score, 0);
});

test("Q1(c): the same comparison twice earns one mark", () => {
  const r = gradeComparison(q1c, {
    similarities: [],
    differences: [
      { left: "single circulatory system", right: "double circulatory system" },
      { left: "blood flows through the heart once", right: "blood flows through the heart twice" },
    ],
  });
  assert.equal(r.score, 1);
  assert.deepEqual(r.duplicates.map((d) => d.id), ["circuit"]);
});

test("Q1(c): the per-group caps and the total cap both hold", () => {
  const r = gradeComparison(q1c, {
    similarities: ["both have a heart", "both have valves", "blood flows through atrium and then ventricle"],
    differences: [
      { left: "single circulatory system", right: "double circulatory system" },
      { left: "2-chambered heart", right: "3-chambered heart" },
    ],
  });
  assert.equal(r.groupResults[0].score, 3, "similarities cap 3");
  assert.equal(r.groupResults[1].score, 2);
  assert.equal(r.score, 4, "total cap 4 even though 5 items were credited");
});

test("Q1(c): a comparison written as a sentence still counts", () => {
  const r = gradeComparison(q1c, {
    similarities: ["fish and amphibians both have a heart"],
    differences: [
      {
        left: "fish have a single circulatory system",
        right: "amphibians have a double circulatory system",
      },
    ],
  });
  assert.equal(r.score, 2);
});

test("Q1(c): empty answer scores 0 and does not throw", () => {
  const r = gradeComparison(q1c, { similarities: [], differences: [{ left: "", right: "" }] });
  assert.equal(r.score, 0);
  assert.equal(hasAnyComparisonEntry({ similarities: [], differences: [{ left: "", right: "" }] }), false);
});

/* ------------------------------------------------------------------ */
/* Existing formats must score exactly as they do today                */
/* ------------------------------------------------------------------ */

test("regression: matching still supports a repeated right-hand category", () => {
  const q = {
    max_marks: 2,
    options: {
      left: ["A", "B"],
      right: ["x", "y"],
      correct: { 0: 0, 1: 0 },
    },
  };
  const r = gradeMatching(q, [
    [0, 0],
    [1, 0],
  ]);
  assert.equal(r.score, 2);
  assert.equal(r.isCorrect, true);
});

test("regression: tick_table per-row scoring unchanged", () => {
  const q = {
    max_marks: 2,
    options: {
      scoringMode: "per_row",
      rows: [
        { text: "scales", correct: [1] },
        { text: "lungs", correct: [0, 1] },
      ],
      columns: ["amphibians", "reptiles"],
    },
  };
  const r = gradeTickTable(q, { 0: [1], 1: [0, 1] });
  assert.equal(r.score, 2);
  assert.equal(gradeTickTable(q, { 0: [1], 1: [0] }).score, 1);
});

test("regression: complete_table keeps its spelling tolerance and strict cells", () => {
  const q = {
    max_marks: 2,
    options: {
      columns: ["name"],
      rows: [
        { cells: [{ kind: "short", accepted: ["mitochondria"] }] },
        { cells: [{ kind: "short", accepted: ["L"], strictExact: true }] },
      ],
    },
  };
  const r = gradeCompleteTable(q, { r0_c0: "mitochondira", r1_c0: "k" });
  assert.equal(r.cellResults.r0_c0.isCorrect, true, "one typo in a long word");
  assert.equal(r.cellResults.r1_c0.isCorrect, false, "single letters are exact");
  assert.equal(gradeCompleteTable(q, { r0_c0: "mitochondira", r1_c0: "l" }).cellResults.r1_c0.isCorrect, true, "case does not matter");
});
