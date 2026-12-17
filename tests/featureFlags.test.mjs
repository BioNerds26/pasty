// tests/featureFlags.test.mjs
// node --test tests/featureFlags.test.mjs
//
// The rule that decides who sees a feature that is still being tested. The point of these tests is
// the safe default: nothing reaches a student unless someone has deliberately set it to "everyone",
// and a feature nobody declared never reaches anyone at all.

import test from "node:test";
import assert from "node:assert/strict";

import { ENZYME_LAB } from "../src/features/defs/enzymeLab.js";
import { HEADER_MASCOT } from "../src/features/defs/headerMascot.js";
import { PHOTOSYNTHESIS_LAB } from "../src/features/defs/photosynthesisLab.js";
import { clearFeatures, registerFeatures } from "../src/lib/featureRegistry.js";
import {
  FEATURE_STATES,
  FEATURE_STATE_WORDS,
  featureActions,
  featureView,
  isFeatureState,
  isFeatureVisible,
  mergeFeatures,
  normalizeState,
  undeclaredFeatureRows,
} from "../src/lib/featureStates.js";

const DECLARED = [ENZYME_LAB, PHOTOSYNTHESIS_LAB, HEADER_MASCOT];
clearFeatures();
registerFeatures(DECLARED);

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

test("who sees a feature that is in a state", () => {
  assert.equal(isFeatureVisible("off", true), false, "off is off even for an admin");
  assert.equal(isFeatureVisible("off", false), false);
  assert.equal(isFeatureVisible("admins", true), true);
  assert.equal(isFeatureVisible("admins", false), false, "an admin-only feature is invisible to a student");
  assert.equal(isFeatureVisible("everyone", true), true);
  assert.equal(isFeatureVisible("everyone", false), true);
  assert.equal(isFeatureVisible("nonsense", false), false, "an unreadable state never shows a student anything");
});

test("every declaration starts at admins only", () => {
  for (const feature of DECLARED) {
    assert.equal(feature.__feature, true, `${feature.key ?? "a declaration"} is valid`);
    assert.equal(feature.state, "admins", `${feature.key} must not start switched on`);
  }
});

// The case this whole change exists for: a feature that never declares a flag.
test("a feature that never declares a flag is off, even if the table says everyone", () => {
  const admin = featureView({ key: "never_declared", tableState: "everyone", isAdmin: true });
  assert.equal(admin.declared, false);
  assert.equal(admin.state, "off", "an undeclared feature has no switch, so the table cannot move it");
  assert.equal(admin.visible, false, "not even an admin sees a feature the build does not declare");

  const student = featureView({ key: "never_declared", tableState: "everyone", isAdmin: false });
  assert.equal(student.visible, false);
});

test("an undeclared feature is off when the table has no row for it either", () => {
  const view = featureView({ key: "half_built_thing", tableState: undefined, isAdmin: true });
  assert.equal(view.state, "off");
  assert.equal(view.visible, false);
});

// The other half of the same rule: declared, but the database does not have its row yet.
test("a declared feature with no row is admin-only, never a student's", () => {
  const student = featureView({ key: "enzyme_lab", tableState: undefined, isAdmin: false });
  assert.equal(student.declared, true);
  assert.equal(student.state, "admins");
  assert.equal(student.visible, false, "a missing row must not open a feature to a student");

  const admin = featureView({ key: "enzyme_lab", tableState: undefined, isAdmin: true });
  assert.equal(admin.visible, true, "the teacher can still try it on the real site");
});

test("a row can open a declared feature to a student, and only when it says everyone", () => {
  assert.equal(featureView({ key: "enzyme_lab", tableState: "everyone", isAdmin: false }).visible, true);
  assert.equal(featureView({ key: "enzyme_lab", tableState: "admins", isAdmin: false }).visible, false);
  assert.equal(featureView({ key: "enzyme_lab", tableState: "off", isAdmin: true }).visible, false);
});

test("an unreadable row value leaves a declared feature at admins only", () => {
  const view = featureView({ key: "enzyme_lab", tableState: "yes", isAdmin: false });
  assert.equal(view.state, "admins");
  assert.equal(view.visible, false);
});

test("the table overrides the fallback, and a missing table leaves it alone", () => {
  const empty = mergeFeatures([], DECLARED);
  assert.equal(empty.length, DECLARED.length);
  assert.equal(empty.find((f) => f.key === "enzyme_lab").state, "admins");

  const on = mergeFeatures([{ key: "enzyme_lab", state: "everyone" }], DECLARED);
  assert.equal(on.find((f) => f.key === "enzyme_lab").state, "everyone");

  const broken = mergeFeatures([{ key: "enzyme_lab", state: "yes" }], DECLARED);
  assert.equal(broken.find((f) => f.key === "enzyme_lab").state, "admins");
});

test("a broken table read leaves every feature on for you only", () => {
  const rows = mergeFeatures([], DECLARED);
  for (const row of rows) {
    assert.equal(row.state, "admins", `${row.key} stays admin-only when the table cannot be read`);
    assert.equal(featureView({ key: row.key, tableState: row.state, isAdmin: false }).visible, false);
  }
});

test("only declared features are switches; a leftover row is kept apart, not shown", () => {
  const rows = mergeFeatures(
    [
      { key: "enzyme_lab", name: "Lab", description: "d", state: "off" },
      { key: "old_feature", name: "Old", description: "gone", state: "everyone" },
    ],
    DECLARED
  );
  assert.equal(rows.length, DECLARED.length, "the list is the declarations, not the table");
  assert.equal(rows.some((f) => f.key === "old_feature"), false, "an undeclared row is not a switch");

  const leftovers = undeclaredFeatureRows(
    [{ key: "enzyme_lab", state: "off" }, { key: "old_feature", state: "everyone" }],
    DECLARED
  );
  assert.deepEqual(leftovers.map((r) => r.key), ["old_feature"]);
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
