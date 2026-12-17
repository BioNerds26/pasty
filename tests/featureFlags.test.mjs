// tests/featureFlags.test.mjs
// node --test tests/featureFlags.test.mjs
//
// The rule that decides who sees a feature that is still being tested. The point of these tests is
// the safe default: nothing reaches a student unless someone has deliberately set it to "everyone".

import test from "node:test";
import assert from "node:assert/strict";

import {
  FEATURE_DEFAULTS,
  FEATURE_STATES,
  FEATURE_STATE_WORDS,
  featureActions,
  isFeatureState,
  isFeatureVisible,
  mergeFeatures,
  normalizeState,
} from "../src/lib/featureStates.js";

test("only the three states are states", () => {
  assert.deepEqual(FEATURE_STATES, ["off", "admins", "everyone"]);
  assert.equal(isFeatureState("admins"), true);
  assert.equal(isFeatureState("on"), false);
  assert.equal(isFeatureState(undefined), false);
});

test("an unknown state falls back to admins only, never to everyone", () => {
  assert.equal(normalizeState("everyone"), "everyone");
  assert.equal(normalizeState("off"), "off");
  assert.equal(normalizeState("on"), "admins");
  assert.equal(normalizeState(""), "admins");
  assert.equal(normalizeState(null), "admins");
  assert.equal(normalizeState(undefined), "admins");
});

test("who sees a feature", () => {
  assert.equal(isFeatureVisible("off", true), false, "off is off even for an admin");
  assert.equal(isFeatureVisible("off", false), false);
  assert.equal(isFeatureVisible("admins", true), true);
  assert.equal(isFeatureVisible("admins", false), false, "an admin-only feature is invisible to a student");
  assert.equal(isFeatureVisible("everyone", true), true);
  assert.equal(isFeatureVisible("everyone", false), true);
  assert.equal(isFeatureVisible("nonsense", false), false, "an unreadable state never shows a student anything");
});

test("every feature this build knows about starts at admins only", () => {
  for (const feature of Object.values(FEATURE_DEFAULTS)) {
    assert.equal(feature.state, "admins", `${feature.key} must not start switched on`);
  }
  assert.ok(FEATURE_DEFAULTS.enzyme_lab, "the lab is the first entry");
});

test("the table overrides the fallback, and a missing table leaves it alone", () => {
  const empty = mergeFeatures([]);
  assert.equal(empty.length, Object.keys(FEATURE_DEFAULTS).length);
  assert.equal(empty.find((f) => f.key === "enzyme_lab").state, "admins");

  const on = mergeFeatures([{ key: "enzyme_lab", state: "everyone" }]);
  assert.equal(on.find((f) => f.key === "enzyme_lab").state, "everyone");

  const broken = mergeFeatures([{ key: "enzyme_lab", state: "yes" }]);
  assert.equal(broken.find((f) => f.key === "enzyme_lab").state, "admins");
});

test("a row the build does not know about is still listed, not dropped", () => {
  const rows = mergeFeatures([
    { key: "enzyme_lab", name: "Lab", description: "d", state: "off" },
    { key: "mascot", name: "Mascot", description: "later", state: "admins" },
  ]);
  const mascot = rows.find((f) => f.key === "mascot");
  assert.ok(mascot, "an older row stays in the list");
  assert.equal(mascot.state, "admins");
  assert.equal(rows.length, Object.keys(FEATURE_DEFAULTS).length + 1);
});

test("the control is two buttons, never a state to decode", () => {
  for (const state of FEATURE_STATES) {
    const actions = featureActions(state);
    assert.equal(actions.length, 2, `${state} shows two buttons`);
    for (const a of actions) {
      assert.ok(FEATURE_STATES.includes(a.to), `${state}: "${a.label}" leads somewhere real`);
      assert.notEqual(a.to, state, `${state}: no button offers the state it is already in`);
      assert.ok(a.label && a.hint, "every button says what it does and what it costs");
    }
    assert.equal(new Set(actions.map((a) => a.to)).size, 2, `${state}: the two buttons differ`);
  }
});

test("off offers a way to try it, on offers a way to switch it off", () => {
  const off = featureActions("off").map((a) => a.label);
  assert.deepEqual(off, ["Try it", "Turn on for everyone"]);

  const admins = featureActions("admins");
  assert.equal(admins[0].to, "everyone");
  assert.equal(admins[1].to, "off", "the second button is always the off switch");
  assert.equal(admins[1].label, "Switch it off");

  const everyone = featureActions("everyone");
  assert.equal(everyone[0].to, "admins", "back to you only, without going dark");
  assert.equal(everyone[1].to, "off");
});

test("every state has words a teacher would use", () => {
  assert.equal(FEATURE_STATE_WORDS.off, "Off");
  assert.equal(FEATURE_STATE_WORDS.admins, "On for you only");
  assert.equal(FEATURE_STATE_WORDS.everyone, "On for everyone");
  for (const state of FEATURE_STATES) assert.ok(FEATURE_STATE_WORDS[state]);
});
