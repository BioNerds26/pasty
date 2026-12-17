// tests/matchingMultiLink.test.mjs
// node --test tests/matchingMultiLink.test.mjs
//
// Some papers draw three lines from one box: "The boxes on the left show parts of a plant cell" has one box on
// the left and six on the right. The component allowed one link per left box, so those questions could not be
// answered at all - a perfect answer scored 1 of 3. These tests pin the rule that replaced it: a box takes as
// many lines as the scheme draws from it, one where the paper draws one, and nothing changes for a one-link box.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  gradeMatching,
  leftLinkAllowance,
  normalizeMatchingOptions,
  normalizePairs,
  toggleLink,
} from "../src/lib/matching.js";

const here = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, here), "utf8");

/* ------------------------------- the two live rows ------------------------------- */

// c0f94b02, read from the bank: one box on the left, six on the right, three lines from that single box.
const THREE_FROM_ONE = {
  left: ["Sexual reproduction"],
  right: [
    "always involves only one parent.",
    "involves gametes.",
    "includes the process of fertilisation.",
    "only occurs in animals.",
    "only produces genetically identical offspring.",
    "results in the formation of a zygote.",
  ],
  correct: [
    { left: 0, right: 1 },
    { left: 0, right: 2 },
    { left: 0, right: 5 },
  ],
};
const THREE_FROM_ONE_Q = { id: "c0f94b02", format: "matching", max_marks: 3, options: THREE_FROM_ONE };

// a2b01947, read from the bank: four parts of a plant cell, five functions, one line from each box.
const ONE_EACH = {
  left: ["cell wall", "chloroplast", "nucleus", "vacuole"],
  right: [
    "contains the genetic material",
    "filled with sap and supports the plant cell",
    "made of cellulose and strengthens the plant cell",
    "site of photosynthesis",
    "site of respiration",
  ],
  correct: [
    { left: 0, right: 2 },
    { left: 1, right: 3 },
    { left: 2, right: 0 },
    { left: 3, right: 1 },
  ],
};
const ONE_EACH_Q = { id: "a2b01947", format: "matching", max_marks: 4, options: ONE_EACH };

const opts = (question) => normalizeMatchingOptions(question.options);

/* ------------------------- a box takes what the scheme draws ------------------------- */

test("the allowance comes from the scheme, box by box", () => {
  const three = opts(THREE_FROM_ONE_Q);
  assert.equal(leftLinkAllowance(three.correctPairs, 0), 3, "one box, three lines drawn from it");

  const four = opts(ONE_EACH_Q);
  for (const l of [0, 1, 2, 3]) {
    assert.equal(leftLinkAllowance(four.correctPairs, l), 1, `box ${l} is drawn once`);
  }
  assert.equal(leftLinkAllowance(four.correctPairs, 0, false), Infinity, "an explicit multi-link row is open");
});

test("three links from the single box are makeable, and score 3 of 3", () => {
  const q = THREE_FROM_ONE_Q;
  const { left, right, correctPairs } = opts(q);
  const link = (pairs, l, r) => toggleLink(pairs, l, r, { correctPairs });

  let pairs = [];
  pairs = link(pairs, 0, 1); // involves gametes
  assert.equal(pairs.length, 1);
  pairs = link(pairs, 0, 2); // includes fertilisation
  assert.equal(pairs.length, 2, "the second line from the same box must not replace the first");
  pairs = link(pairs, 0, 5); // forms a zygote
  assert.equal(pairs.length, 3);

  const clean = normalizePairs(pairs, left.length, right.length);
  assert.deepEqual(clean, [
    [0, 1],
    [0, 2],
    [0, 5],
  ]);

  const result = gradeMatching(q, clean);
  assert.equal(result.score, 3);
  assert.equal(result.maxMarks, 3);
  assert.equal(result.isCorrect, true);
  assert.equal(result.falsePositives, 0);
});

test("a fourth line on a three-line box replaces the oldest, never over-draws", () => {
  const { correctPairs } = opts(THREE_FROM_ONE_Q);
  const link = (pairs, l, r) => toggleLink(pairs, l, r, { correctPairs });

  let pairs = [];
  pairs = link(pairs, 0, 1);
  pairs = link(pairs, 0, 2);
  pairs = link(pairs, 0, 5);
  pairs = link(pairs, 0, 0); // a fourth, wrong line

  assert.deepEqual(pairs, [
    [0, 2],
    [0, 5],
    [0, 0],
  ]);
  // The component cannot leave the box over-drawn, so the strict "R if more than one line" rule stays a
  // guard for stored submissions rather than something the interface can trip.
  const result = gradeMatching(THREE_FROM_ONE_Q, pairs);
  assert.equal(result.score, 2, "two correct lines of three still pay two marks");
});

/* ----------------------- one-link questions behave exactly as before ----------------------- */

test("a one-link box still replaces its link when the student picks another option", () => {
  const { correctPairs } = opts(ONE_EACH_Q);
  let pairs = toggleLink([], 0, 2, { correctPairs });
  assert.deepEqual(pairs, [[0, 2]]);

  pairs = toggleLink(pairs, 0, 0, { correctPairs });
  assert.deepEqual(pairs, [[0, 0]], "the old link is replaced, not added to");

  pairs = toggleLink(pairs, 0, 1, { correctPairs });
  assert.deepEqual(pairs, [[0, 1]]);
});

test("all four one-link boxes still score 4 of 4", () => {
  const { left, right, correctPairs } = opts(ONE_EACH_Q);
  let pairs = [];
  for (const [l, r] of correctPairs) pairs = toggleLink(pairs, l, r, { correctPairs });

  const clean = normalizePairs(pairs, left.length, right.length);
  assert.equal(clean.length, 4);
  const result = gradeMatching(ONE_EACH_Q, clean);
  assert.equal(result.score, 4);
  assert.equal(result.isCorrect, true);
});

test("tapping the same pair again unlinks it", () => {
  const { correctPairs } = opts(ONE_EACH_Q);
  let pairs = toggleLink([], 1, 3, { correctPairs });
  assert.deepEqual(pairs, [[1, 3]]);
  pairs = toggleLink(pairs, 1, 3, { correctPairs });
  assert.deepEqual(pairs, []);
});

test("a right box drawn once keeps one link when the row says so", () => {
  const { correctPairs } = opts(THREE_FROM_ONE_Q);
  // oneLinePerRight is off on these rows, so two left boxes may share a right one; when it is on, the
  // right box behaves the way it always has.
  let pairs = toggleLink([], 0, 4, { correctPairs, oneLinePerRight: true });
  pairs = toggleLink(pairs, 0, 4, { correctPairs, oneLinePerRight: true });
  assert.deepEqual(pairs, [], "same pair toggles off");
});

test("the interface and the marker agree on the allowance", () => {
  // Whatever a box allows, a submission filling exactly that allowance scores full marks, and the grader
  // never treats the last line as an over-draw.
  for (const q of [THREE_FROM_ONE_Q, ONE_EACH_Q]) {
    const { correctPairs } = opts(q);
    let pairs = [];
    for (const [l, r] of correctPairs) pairs = toggleLink(pairs, l, r, { correctPairs });
    const result = gradeMatching(q, pairs);
    assert.equal(result.isCorrect, true, `a full correct answer on ${q.id} must be marked correct`);
    assert.equal(result.score, q.max_marks);
  }
});

/* --------------------------------- the wiring, pinned --------------------------------- */

test("the component links through the tested function", () => {
  const src = read("src/components/MatchingQuestion.jsx");
  assert.match(src, /toggleLink\(pairs, lIdx, rIdx, \{ correctPairs, oneLinePerLeft, oneLinePerRight \}\)/);
  assert.doesNotMatch(
    src,
    /if \(oneLinePerLeft && l === lIdx\) return false/,
    "the old one-link-per-left-box filter must not come back"
  );
});
