// tests/hubOpenLabs.test.mjs
//
// The hub showed no labs to anybody, admin or student, while every switch in the table said 'everyone'.
// The cause was one line: it read `.key` off what `useFeature` returns, and that hook returns state,
// declared, loading and visible, and no key. Every key came back undefined and the hub filtered its own
// list down to nothing.
//
// These tests hold the shape the hook actually returns, so the same mistake cannot come back quietly.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { LAB_REGISTRY, openLabs } from "../src/lib/labRegistry.js";
import { featureView } from "../src/lib/featureStates.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const KEYS = LAB_REGISTRY.map((lab) => lab.key);

// What useFeature returns: no key.
const view = (state, isAdmin = false) => {
  const v = featureView({ key: "unused", tableState: state, isAdmin, declared: true });
  return { state: v.state, declared: v.declared, loading: false, visible: v.visible };
};

test("a student sees every lab whose switch says everyone", () => {
  const features = KEYS.map(() => view("everyone"));
  const labs = openLabs(KEYS, features);
  assert.equal(labs.length, LAB_REGISTRY.length, "the hub is empty while every switch is on");
  assert.deepEqual(labs.map((l) => l.key), LAB_REGISTRY.map((l) => l.key));
});

test("a student sees nothing when the switches are off or admin-only", () => {
  assert.equal(openLabs(KEYS, KEYS.map(() => view("off"))).length, 0);
  assert.equal(openLabs(KEYS, KEYS.map(() => view("admins", false))).length, 0);
  assert.equal(openLabs(KEYS, KEYS.map(() => view("admins", true))).length, LAB_REGISTRY.length);
});

test("a mixed set shows exactly the open ones", () => {
  const features = KEYS.map((key, i) => view(i % 2 === 0 ? "everyone" : "off"));
  const labs = openLabs(KEYS, features);
  assert.equal(labs.length, Math.ceil(KEYS.length / 2));
  for (const lab of labs) assert.equal(KEYS.indexOf(lab.key) % 2, 0);
});

test("the feature view really has no key, which is why the hub must not read one", () => {
  const v = view("everyone");
  assert.equal("key" in v, false, "useFeature now returns a key: the hub could rely on it, but must not");
});

test("the hub takes its keys from its own list and never from the hook", () => {
  const hub = read("src/pages/Experiments.jsx");
  assert.match(hub, /const LAB_KEYS = \[/);
  assert.match(hub, /openLabs\(LAB_KEYS, features\)/);
  assert.doesNotMatch(hub, /\.map\(\(f\) => f\.key\)/, "the hub is reading a key off the feature view again");
});
