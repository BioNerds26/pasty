// tests/sourceCode.test.mjs
// node --test tests/sourceCode.test.mjs
//
// Shapes taken from codes already in the bank: 0610_s26_31_q1_d, 0610_w24_33_q3_bii,
// 0610_s22_33_q3_aii, 0610_m22_32_q3_aii, 0610_s16_32_q6_bii, 0610_w16_31_q6_a.

import test from "node:test";
import assert from "node:assert/strict";

import {
  compactSubLabel,
  deriveSourceCode,
  missingSourceCodeParts,
} from "../src/lib/sourceCode.js";

const base = {
  board: "cambridge_0610",
  paper: "paper_3",
  year: "2026",
  session: "may_jun",
  variant: "1",
  questionNumber: "1",
  subLabel: "d",
};

test("the two codes from the brief", () => {
  assert.equal(deriveSourceCode(base), "0610_s26_31_q1_d");
  assert.equal(
    deriveSourceCode({ ...base, year: "2024", session: "oct_nov", variant: "3", questionNumber: "3", subLabel: "b(i)" }),
    "0610_w24_33_q3_bi"
  );
});

test("codes already in the bank come out the same way", () => {
  assert.equal(
    deriveSourceCode({ ...base, year: "2022", variant: "3", questionNumber: "3", subLabel: "a(ii)" }),
    "0610_s22_33_q3_aii"
  );
  assert.equal(
    deriveSourceCode({ ...base, year: "2022", session: "feb_mar", paper: "paper_3", variant: "2", questionNumber: "3", subLabel: "a(ii)" }),
    "0610_m22_32_q3_aii"
  );
  assert.equal(
    deriveSourceCode({ ...base, year: "2016", session: "oct_nov", paper: "paper_3", variant: "1", questionNumber: "6", subLabel: "a" }),
    "0610_w16_31_q6_a"
  );
});

test("a double-letter sub label keeps both letters", () => {
  assert.equal(deriveSourceCode({ ...base, subLabel: "b(ii)" }), "0610_s26_31_q1_bii");
  assert.equal(deriveSourceCode({ ...base, subLabel: "b (ii)" }), "0610_s26_31_q1_bii");
  assert.equal(compactSubLabel("b(ii)"), "bii");
  assert.equal(compactSubLabel("(i)"), "i");
  assert.equal(compactSubLabel("a ii"), "aii");
});

test("no sub label means no trailing underscore", () => {
  assert.equal(deriveSourceCode({ ...base, subLabel: "" }), "0610_s26_31_q1");
  assert.equal(deriveSourceCode({ ...base, subLabel: null }), "0610_s26_31_q1");
});

test("a missing variant drops out of the paper segment", () => {
  assert.equal(deriveSourceCode({ ...base, variant: "" }), "0610_s26_3_q1_d");
  assert.equal(deriveSourceCode({ ...base, variant: undefined }), "0610_s26_3_q1_d");
  assert.equal(
    missingSourceCodeParts({ ...base, variant: "" }).includes("variant"),
    false,
    "a variant is not required to derive a code"
  );
});

test("a paper that has no variants at all", () => {
  assert.equal(
    deriveSourceCode({
      board: "edexcel_4bi1",
      paper: "paper_1b",
      year: "2022",
      session: "jan",
      variant: "",
      questionNumber: "3",
      subLabel: "",
    }),
    "4bi1_j22_1b_q3"
  );
});

test("never invents a code: each missing part leaves it empty", () => {
  assert.equal(deriveSourceCode({ ...base, year: "" }), "", "no year");
  assert.equal(deriveSourceCode({ ...base, board: "" }), "", "no board");
  assert.equal(deriveSourceCode({ ...base, board: "some_other_board" }), "", "unknown board");
  assert.equal(deriveSourceCode({ ...base, paper: "" }), "", "no paper");
  assert.equal(deriveSourceCode({ ...base, questionNumber: "" }), "", "no question number");
  assert.equal(deriveSourceCode({}), "");
});

test("the hint names what is missing", () => {
  assert.deepEqual(missingSourceCodeParts(base), []);
  assert.deepEqual(missingSourceCodeParts({ ...base, year: "", variant: "" }), ["year"]);
  assert.deepEqual(
    missingSourceCodeParts({ board: "", paper: "", year: "", questionNumber: "" }).sort(),
    ["board", "paper", "question number", "session", "year"]
  );
});

test("a variant typed as v2 or Variant 2 still gives the digits", () => {
  assert.equal(deriveSourceCode({ ...base, variant: "v2" }), "0610_s26_32_q1_d");
  assert.equal(deriveSourceCode({ ...base, variant: "Variant 2" }), "0610_s26_32_q1_d");
});

test("the session segment is what the year filter looks for", () => {
  // practice.js filters on source_code ilike '%_s23_%' and friends.
  assert.match(deriveSourceCode({ ...base, year: "2023" }), /_s23_/);
  assert.match(deriveSourceCode({ ...base, year: "2023", session: "oct_nov" }), /_w23_/);
  assert.match(deriveSourceCode({ ...base, year: "2023", session: "feb_mar" }), /_m23_/);
});
