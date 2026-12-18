// tests/stemSegments.test.mjs
// node --test tests/stemSegments.test.mjs
//
// A figure reference in a stem becomes a chip, and the full stop after it belongs to the chip.
// Left as loose text, that full stop starts a line on its own at 392 and the stem reads
// "shown in [Fig. 7.2]" followed by a stray mark. The stems are right, so the split is pinned
// here rather than in the data.
//
// The five rows below are published bank rows that reproduced the orphan at 392 before the fix:
// 0610_w21_33_q7b, 0610_s23_32_q2a, 0610_s18_62_q2_aii, 0610_m22_32_q1_c and 0610_w22_32_q1_a.

import test from "node:test";
import assert from "node:assert/strict";

import { normalizeMediaList, stemSegments } from "../src/lib/stemSegments.js";

const media = normalizeMediaList([
  "https://example.invalid/question-images/cambridge_0610/0610_w21_33_q7b_fig2.webp",
]);

const chips = (segments) => segments.filter((s) => s.type === "ref");

test("the full stop after a figure chip belongs to the chip", () => {
  const segments = stemSegments("Cell types are shown in Fig. 7.2.", media);
  const ref = chips(segments);
  assert.equal(ref.length, 1);
  assert.equal(ref[0].text, "Fig. 7.2");
  assert.equal(ref[0].trailing, ".");
  // Nothing is left behind in the text that follows: no stray full stop to start a line.
  const after = segments[segments.indexOf(ref[0]) + 1];
  assert.ok(!after || !String(after.text).startsWith("."));
  assert.equal(segments.map((s) => s.text + (s.trailing ?? "")).join(""), "Cell types are shown in Fig. 7.2.");
});

test("a comma or a closing bracket after the chip travels with it", () => {
  const both = stemSegments("See Fig. 7.2, then Fig. 7.2).", media);
  const refs = chips(both);
  assert.equal(refs[0].trailing, ",");
  assert.equal(refs[1].trailing, ").");
});

test("a full stop that is not after a chip is left where it is", () => {
  const segments = stemSegments("First sentence. The diagram in Fig. 7.2 shows it.", media);
  assert.equal(segments[0].type, "text");
  assert.ok(segments[0].text.startsWith("First sentence."));
});

test("a reference with no image behind it stays plain text", () => {
  // Two images, so the "only one picture, so it must be that one" fallback cannot fire.
  const two = normalizeMediaList([
    "https://example.invalid/question-images/cambridge_0610/0610_w21_33_q7b_fig2.webp",
    "https://example.invalid/question-images/cambridge_0610/0610_w21_33_q7b_fig3.webp",
  ]);
  const segments = stemSegments("Use the key in Fig. 9.9.", two);
  assert.equal(chips(segments).length, 0);
  assert.equal(segments.map((s) => s.text).join(""), "Use the key in Fig. 9.9.");
});

test("a stem with no media is one plain run", () => {
  const segments = stemSegments("State two features of the cell.", []);
  assert.deepEqual(segments, [{ type: "text", text: "State two features of the cell." }]);
});

test("nothing is lost or duplicated on a multi-reference stem", () => {
  const stem =
    "Fig. 7.1 shows the apparatus. The results are in Table 7.1.\nUse both to answer part (b).";
  const segments = stemSegments(stem, media);
  assert.equal(segments.map((s) => s.text + (s.trailing ?? "")).join(""), stem);
});

// The caption the chip opens must be the question's own words, not the file name's guess.
test("a chip opens the image under the name the stem used", async () => {
  const { chipTarget } = await import("../src/lib/stemSegments.js");
  const media = { url: "/fig_2.png", label: "Fig. 2", isTable: false };
  const target = chipTarget({ type: "ref", text: "Fig. 1.2", media });
  assert.equal(target.label, "Fig. 1.2");
  assert.equal(target.url, "/fig_2.png");
  assert.equal(chipTarget({ type: "text", text: "x" }), null);
  assert.equal(chipTarget({ type: "ref", media }).label, "Fig. 2");
});
