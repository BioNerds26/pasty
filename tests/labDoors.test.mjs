// tests/labDoors.test.mjs
// node --test tests/labDoors.test.mjs
//
// The labs the Paper 6 card offers. What matters here is that each entry points at a page that
// exists, names a switch this build declares, and says something a student can read. The switch
// that decides whether a lab is listed at all is tested in tests/featureFlags.test.mjs.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ENZYME_LAB } from "../src/features/defs/enzymeLab.js";
import { FOOD_LAB } from "../src/features/defs/foodTestsLab.js";
import { OSMOSIS_LAB } from "../src/features/defs/osmosisLab.js";
import { PHOTOSYNTHESIS_LAB } from "../src/features/defs/photosynthesisLab.js";
import { EXPERIMENT } from "../src/lib/experiments.js";
import { doorByKey, LAB_DOORS } from "../src/lib/labDoors.js";
import { OSMOSIS_EXPERIMENT } from "../src/lib/osmosis.js";
import { PHOTO_EXPERIMENT } from "../src/lib/photosynthesis.js";
import { TRANSPIRATION_EXPERIMENT } from "../src/lib/transpiration.js";
import { TRANSPIRATION_LAB } from "../src/features/defs/transpirationLab.js";
import { RESPIRATION_EXPERIMENT } from "../src/lib/respiration.js";
import { RESPIRATION_LAB } from "../src/features/defs/respirationLab.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DEFS = path.join(ROOT, "src", "features", "defs");

test("the card offers every lab, each on its own page", () => {
  assert.equal(LAB_DOORS.length, 6);
  assert.equal(doorByKey(ENZYME_LAB.key).path, EXPERIMENT.path);
  assert.equal(doorByKey(OSMOSIS_LAB.key).path, OSMOSIS_EXPERIMENT.path);
  assert.equal(doorByKey(PHOTOSYNTHESIS_LAB.key).path, PHOTO_EXPERIMENT.path);
  assert.equal(doorByKey(TRANSPIRATION_LAB.key).path, TRANSPIRATION_EXPERIMENT.path);
  assert.equal(doorByKey(RESPIRATION_LAB.key).path, RESPIRATION_EXPERIMENT.path);
});

test("each entry names a switch this build declares", () => {
  const declared = new Set();
  for (const name of fs.readdirSync(DEFS).filter((n) => n.endsWith(".js"))) {
    const source = fs.readFileSync(path.join(DEFS, name), "utf8");
    const key = source.match(/key:\s*"([a-z0-9_]+)"/)?.[1];
    if (key) declared.add(key);
  }
  const seen = new Set();
  for (const door of LAB_DOORS) {
    assert.ok(declared.has(door.key), `${door.key}: no declaration in src/features/defs/`);
    assert.equal(seen.has(door.key), false, `${door.key} is listed twice`);
    seen.add(door.key);
  }
  assert.deepEqual(
    [...seen].sort(),
    [
      ENZYME_LAB.key,
      OSMOSIS_LAB.key,
      FOOD_LAB.key,
      TRANSPIRATION_LAB.key,
      RESPIRATION_LAB.key,
      PHOTOSYNTHESIS_LAB.key,
    ].sort()
  );
});

test("every entry says what the student does, and points at a lab page", () => {
  for (const door of LAB_DOORS) {
    assert.ok(door.lab.length > 5, `${door.key}: needs a name`);
    assert.ok(door.blurb.length > 30, `${door.key}: needs one line saying what happens`);
    assert.match(door.path, /^\/experiments\/[a-z-]+$/);
  }
  assert.equal(doorByKey("nope"), null);
});
