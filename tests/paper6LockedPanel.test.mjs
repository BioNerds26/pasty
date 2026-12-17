// tests/paper6LockedPanel.test.mjs
// node --test tests/paper6LockedPanel.test.mjs
//
// The panel a free student sees where the Paper 6 skills would be, and the badge that says a
// screen is not open yet. Two things matter: the label is IN TESTING, the same string the lab
// doors use, and nothing on the panel promises anything. A promise is what turns a panel into a
// complaint when the feature does not arrive, so the words are pinned here.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { PAPER_6_LOCKED_COPY } from "../src/lib/paper6LockedCopy.js";
import { IN_TESTING } from "../src/lib/statusLabels.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const PANEL = read("src/components/Paper6Locked.jsx");
const SETUP = read("src/pages/PracticeSetup.jsx");
const BADGE = read("src/components/InTestingBadge.jsx");
const DOORS = ["src/pages/ExperimentEnzyme.jsx", "src/pages/ExperimentPhotosynthesis.jsx"];

test("the status label is IN TESTING, in one place", () => {
  assert.equal(IN_TESTING, "IN TESTING");
  assert.match(BADGE, /\{IN_TESTING\}/);
});

test("the panel shows the shared badge", () => {
  assert.match(PANEL, /<InTestingBadge/);
});

test("the panel says what the student does in it", () => {
  assert.ok(PAPER_6_LOCKED_COPY.title.length > 3, "needs a title");
  assert.ok(PAPER_6_LOCKED_COPY.body.length > 40, "needs one line saying what the student does");
  assert.match(PAPER_6_LOCKED_COPY.body, /skill/i);
});

test("neither the panel copy nor the label promises anything", () => {
  const words = [...Object.values(PAPER_6_LOCKED_COPY), IN_TESTING].join(" ");
  for (const forbidden of [/pro\b/i, /soon/i, /upgrade/i, /unlock/i, /free/i, /\b20\d\d\b/]) {
    assert.doesNotMatch(words, forbidden, `must not promise: ${forbidden}`);
  }
});

test("the panel has no way in and no lab card", () => {
  assert.doesNotMatch(PANEL, /<button/, "a button here would promise a door that does not open");
  assert.doesNotMatch(PANEL, /TheLab|LabDoors|labDoors/, "the lab card belongs in the open Paper 6 view only");
  assert.doesNotMatch(PANEL, /onUpgrade/);
});

test("the free student gets the panel, a Pro student gets the skills", () => {
  assert.match(SETUP, /isPro \? \(/);
  assert.match(SETUP, /<Paper6Locked \/>/);
  assert.doesNotMatch(SETUP, /Paper6Locked onUpgrade/);
});

test("both lab doors carry the same badge and keep their sentence", () => {
  for (const door of DOORS) {
    const source = read(door);
    assert.match(source, /<InTestingBadge \/>/, `${door}: needs the status badge`);
    assert.match(source, /The virtual lab is not open yet/, `${door}: keeps its sentence`);
  }
});
