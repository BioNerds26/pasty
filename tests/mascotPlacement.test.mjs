// tests/mascotPlacement.test.mjs
// node --test tests/mascotPlacement.test.mjs
//
// The owl may only appear on main pages, its switch is the same feature_flags row the labs use,
// and its entrance plays once per page load rather than once per route. These cases pin all three.

import test from "node:test";
import assert from "node:assert/strict";

import { HEADER_MASCOT } from "../src/features/defs/headerMascot.js";
import { registerFeatures } from "../src/lib/featureRegistry.js";
import {
  createEntryGuard,
  MASCOT_DANCE_RUN,
  MASCOT_FEATURE,
  mascotBreakText,
  mascotLine,
  mascotRouteAllows,
  mascotRouteMode,
  mascotSignal,
  onMascotSignal,
} from "../src/lib/mascot.js";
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

test("the question screen is quiet: she is there, but she never speaks", () => {
  assert.equal(mascotRouteMode("/practice/session"), "quiet");
  assert.equal(mascotRouteMode("/practice/session/"), "quiet");
  assert.equal(mascotRouteMode("/practice/session?set=42"), "quiet");
  assert.equal(mascotRouteAllows("/practice/session"), false, "not a page she may talk on");
});

test("every other question-shaped screen stays off limits", () => {
  for (const route of ["/try", "/welcome-challenge", "/report"]) {
    assert.equal(mascotRouteMode(route), "off", route);
    assert.equal(mascotRouteAllows(route), false, route);
  }
});

test("the pages she talks on are full pages, everything else is off", () => {
  for (const route of ["/", "/dashboard", "/practice", "/revision", "/plan", "/profile"]) {
    assert.equal(mascotRouteMode(route), "full", route);
  }
  for (const route of ["/admin", "/admin/ai-grading", "/login", "/signup", "/privacy", "/terms", "/p/abc123"]) {
    assert.equal(mascotRouteMode(route), "off", route);
  }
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


// ---------- what she says ----------
const facts = (over = {}) => ({ attempts: 40, weak: null, missed: 0, ...over });

test("a brand new account has nothing true to say, so she says nothing", () => {
  assert.equal(mascotLine(null), null);
  assert.equal(mascotLine({ attempts: 0, weak: null, missed: 0 }), null);
});

test("the weakest chapter is the sentence, with the questions left to fix and one button", () => {
  const line = mascotLine(
    facts({ weak: { topicId: 6, title: "Plant nutrition", accuracy: 48, toFix: 4 } })
  );
  assert.equal(line.text, "Plant nutrition is your weakest, 48%. 4 questions there to fix.");
  assert.equal(line.cta, "Practise it");
  assert.equal(line.href, "/practice/session?mode=classified&topic=6");
});

test("one question to fix reads as one question", () => {
  const line = mascotLine(facts({ weak: { topicId: 5, title: "Enzymes", accuracy: 71, toFix: 1 } }));
  assert.equal(line.text, "Enzymes is your weakest, 71%. 1 question there to fix.");
});

test("nothing left to fix in the weakest chapter drops the count, not the sentence", () => {
  const line = mascotLine(facts({ weak: { topicId: 5, title: "Enzymes", accuracy: 75, toFix: 0 } }));
  assert.equal(line.text, "Enzymes is your weakest, 75%.");
  assert.equal(line.href, "/practice/session?mode=classified&topic=5");
});

test("with no weak chapter she falls back to the questions he missed", () => {
  const line = mascotLine(facts({ missed: 7 }));
  assert.equal(line.text, "7 questions you missed are waiting.");
  assert.equal(line.href, "/practice/session?mode=wrong");
});

test("two missed questions are not worth a sentence", () => {
  assert.equal(mascotLine(facts({ missed: 2 })), null);
});

test("the break line carries the real number of minutes", () => {
  assert.equal(mascotBreakText(45), "45 minutes in. Take five, then the next set.");
  assert.equal(mascotBreakText(64), "64 minutes in. Take five, then the next set.");
});

// ---------- the bus ----------
test("an answer reaches whoever is listening, and a listener that throws cannot break it", () => {
  const seen = [];
  const stopBad = onMascotSignal(() => {
    throw new Error("boom");
  });
  const stop = onMascotSignal((type, detail) => seen.push([type, detail]));
  mascotSignal("correct", { run: MASCOT_DANCE_RUN });
  stop();
  stopBad();
  mascotSignal("wrong", { result: "wrong" });
  assert.deepEqual(seen, [["correct", { run: 5 }]]);
});

test("five right in a row is where the dance starts", () => {
  assert.equal(MASCOT_DANCE_RUN, 5);
});
