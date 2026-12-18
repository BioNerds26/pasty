// tests/labScript.test.mjs
//
// The hook rule: before the first run a student sees the opening line only, because the whole script
// in front of the bench makes the bench optional.

import test from "node:test";
import assert from "node:assert/strict";

import { DODO_SCRIPTS, scriptFor, visibleBeats } from "../src/lib/labScript.js";

test("both labs have a script with timed beats", () => {
  for (const key of ["enzyme_lab", "photosynthesis_lab"]) {
    const s = scriptFor(key);
    assert.ok(s, `${key} has no script`);
    assert.ok(s.beats.length >= 5);
    assert.equal(s.seconds, 80);
    for (const b of s.beats) assert.match(b.at, /^\d+-\d+s$/);
  }
});

test("before the first run the student sees the opening line and nothing else", () => {
  const script = scriptFor("enzyme_lab");
  const locked = visibleBeats(script, { unlocked: false, open: false });
  assert.equal(locked.length, 1);
  assert.equal(locked[0].at, "0-5s");
});

test("after the first run the whole script is there, and the toggle can fold it away", () => {
  const script = scriptFor("enzyme_lab");
  assert.equal(visibleBeats(script, { unlocked: true, open: true }).length, script.beats.length);
  assert.equal(visibleBeats(script, { unlocked: true, open: false }).length, 0);
});

test("the toggle cannot unlock a script the run has not unlocked", () => {
  const script = scriptFor("enzyme_lab");
  assert.equal(visibleBeats(script, { unlocked: false, open: true }).length, 1);
});

test("the hook never answers its own question", () => {
  const script = scriptFor("enzyme_lab");
  const opening = script.beats[0].line.toLowerCase();
  assert.ok(!/40 ?\u00b0c/.test(opening), "the opening line gives away the optimum");
  assert.ok(!/denatur/.test(opening), "the opening line gives away the mechanism");
});

test("an unknown lab has no script rather than a broken one", () => {
  assert.equal(scriptFor("nope"), null);
  assert.deepEqual(visibleBeats(null), []);
  assert.ok(Object.keys(DODO_SCRIPTS).length >= 2);
});
