// tests/mascotPlacement.test.mjs
// node --test tests/mascotPlacement.test.mjs
//
// The owl may only appear on main pages, its switch is the same feature_flags row the labs use,
// and its entrance plays once per page load rather than once per route. These cases pin all three.

import test from "node:test";
import assert from "node:assert/strict";

import { HEADER_MASCOT } from "../src/features/defs/headerMascot.js";
import { createEntryGuard, MASCOT_FEATURE, mascotRouteAllows } from "../src/lib/mascot.js";
import { registerFeatures } from "../src/lib/featureRegistry.js";
import { featureView, isFeatureVisible } from "../src/lib/featureStates.js";

registerFeatures([HEADER_MASCOT]);

test("the owl is a feature_flags row, keyed header_mascot", () => {
  assert.equal(MASCOT_FEATURE, "header_mascot");
  assert.equal(HEADER_MASCOT.key, MASCOT_FEATURE, "the page and the switch read one declaration");
  assert.equal(HEADER_MASCOT.state, "admins");
});

test("a missing row leaves the owl on admins only, never on for students", () => {
  const fallback = featureView({ key: MASCOT_FEATURE, tableState: undefined, isAdmin: false });
  assert.equal(fallback.state, "admins");
  assert.equal(fallback.visible, false);
  assert.equal(isFeatureVisible(fallback.state, true), true);
});

test("off hides it from everyone, everyone shows it to everyone", () => {
  assert.equal(isFeatureVisible("off", true), false);
  assert.equal(isFeatureVisible("off", false), false);
  assert.equal(isFeatureVisible("everyone", false), true);
});

test("the home page and the five navbar pages are allowed", () => {
  for (const route of ["/", "/dashboard", "/practice", "/revision", "/plan", "/profile"]) {
    assert.equal(mascotRouteAllows(route), true, route);
  }
});

test("a trailing slash or a query string does not change the answer", () => {
  assert.equal(mascotRouteAllows("/dashboard/"), true);
  assert.equal(mascotRouteAllows("/plan?tab=week"), true);
  assert.equal(mascotRouteAllows("/revision#history"), true);
  assert.equal(mascotRouteAllows(""), true);
});

test("a question session and its results are never allowed", () => {
  assert.equal(mascotRouteAllows("/practice/session"), false);
  assert.equal(mascotRouteAllows("/practice/session/"), false);
  assert.equal(mascotRouteAllows("/practice/session?set=42"), false);
  assert.equal(mascotRouteAllows("/try"), false);
  assert.equal(mascotRouteAllows("/welcome-challenge"), false);
  assert.equal(mascotRouteAllows("/report"), false);
});

test("the admin panel, auth pages and legal pages are never allowed", () => {
  for (const route of ["/admin", "/admin/ai-grading", "/login", "/signup", "/privacy", "/terms", "/p/abc123"]) {
    assert.equal(mascotRouteAllows(route), false, route);
  }
});

test("the entrance is taken once per page load, not once per route", () => {
  const guard = createEntryGuard();
  assert.equal(guard.take(), true, "first mount plays it");
  assert.equal(guard.take(), false, "a route change must not play it again");
  assert.equal(guard.take(), false);
  assert.equal(guard.played, true);
});

test("a fresh page load starts a fresh guard", () => {
  const first = createEntryGuard();
  first.take();
  const second = createEntryGuard();
  assert.equal(second.take(), true);
});
