// tests/labDocs.test.mjs
//
// Every lab carries a review document, and every one of them states the language rule and marks what
// still needs a teacher's eye. A lab whose review document is missing is a lab nobody can check.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { LAB_DOORS } from "../src/lib/labDoors.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DOCS = path.join(ROOT, "docs");

const DOC_OF = {
  enzyme_lab: "experiment-enzyme-temperature-review.md",
  photosynthesis_lab: "experiment-photosynthesis-review.md",
  osmosis_lab: "experiment-osmosis-review.md",
  food_tests_lab: "experiment-food-tests-review.md",
  transpiration_lab: "experiment-transpiration-review.md",
  respiration_lab: "experiment-respiration-review.md",
};

test("every lab has a review document, and it states the language rule", () => {
  for (const door of LAB_DOORS) {
    const name = DOC_OF[door.key];
    assert.ok(name, `${door.key} has no review document mapped`);
    const file = path.join(DOCS, name);
    assert.ok(fs.existsSync(file), `${door.key}: docs/${name} is missing`);
    const text = fs.readFileSync(file, "utf8");
    assert.match(text, /lab-language-rule\.md/, `${door.key}: the review document does not carry the language rule`);
    assert.match(text, /review/i, `${door.key}: nothing is marked for the teacher`);
  }
});

test("the rule itself is written down", () => {
  const rule = fs.readFileSync(path.join(DOCS, "lab-language-rule.md"), "utf8");
  assert.match(rule, /Arabic/);
  assert.match(rule, /English/);
});
