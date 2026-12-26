// tests/labQuestionMap.test.mjs
//
// The link from a question to the lab that teaches it: every code points at a lab that exists, no code
// points at two labs, the counts are the ones the map document states, and a question whose code is not
// in the map gets no link rather than a wrong one.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { LAB_BY_KEY, LAB_OF_CODE, codesForLab, labCounts, labForCode } from "../src/lib/labQuestionMap.js";
import { LAB_DOORS } from "../src/lib/labDoors.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("every mapped lab is a lab this build declares and opens", () => {
  const doorKeys = new Set(LAB_DOORS.map((door) => door.key));
  for (const [key, lab] of Object.entries(LAB_BY_KEY)) {
    assert.ok(doorKeys.has(key), `${key} is not in the door list`);
    assert.match(lab.path, /^\/experiments\/[a-z-]+$/);
    assert.ok(lab.title.length > 4);
  }
  for (const [code, key] of Object.entries(LAB_OF_CODE)) {
    assert.ok(LAB_BY_KEY[key], `${code} points at ${key}, which is not a lab`);
  }
});

test("the counts are the ones the map document states", () => {
  assert.deepEqual(labCounts(), { enzyme_lab: 16, food_tests_lab: 144, osmosis_lab: 39 });
  assert.equal(Object.keys(LAB_OF_CODE).length, 199);
  assert.equal(codesForLab("enzyme_lab").length, 16);
  assert.equal(codesForLab("transpiration_lab").length, 0, "nothing in the bank describes the potometer");
});

test("a code in the bank's own shape finds its lab, and anything else finds nothing", () => {
  assert.equal(labForCode("0610_m16_62_q1_i").key, "enzyme_lab");
  assert.equal(labForCode("0610_m21_62_q1_ai").key, "osmosis_lab");
  assert.equal(labForCode("0610_m22_62_q1_d").key, "food_tests_lab");
  assert.equal(labForCode("0610_s18_61_q2_bii"), null, "an unmapped question gets no link");
  assert.equal(labForCode(""), null);
  assert.equal(labForCode(null), null);
  assert.equal(labForCode(undefined), null);
});

test("the codes are the bank's shape, not the paper's long form", () => {
  for (const code of Object.keys(LAB_OF_CODE)) {
    assert.match(code, /^0610_[smw]\d{2}_6[123]_q\d+_[a-z]+$/, `${code} is not a source_code`);
  }
});

test("the question card draws the link, and only through the lab's own switch", () => {
  const card = read("src/components/QuestionCard.jsx");
  assert.match(card, /labForCode\(question\.source_code\)/);
  const hint = read("src/components/experiment/LabHint.jsx");
  assert.match(hint, /useFeature\(lab\.key\)/);
  assert.match(hint, /if \(!feature\.visible\) return null/);
});
