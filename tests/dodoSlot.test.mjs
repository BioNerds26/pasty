// tests/dodoSlot.test.mjs
// node --test tests/dodoSlot.test.mjs
//
// Dodo's slot, and the owner's hard rule about it: the skip is a button the same size as the one
// beside it, sitting in the same row as her name, in every state of the slot, including the
// stills-and-script state that ships before any film exists. A skip that looks like a disclaimer is
// a skip nobody takes, so the shape of it is pinned here rather than left to a stylesheet review.
//
// The second rule is the explanation: a second slot, after the first attempt, never before it.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  DODO_EXPLANATIONS,
  DODO_SCRIPTS,
  explanationFor,
  explanationVisible,
  scriptFor,
  transcriptBeats,
} from "../src/lib/labScript.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const SLOT = read("src/components/experiment/DodoSlot.jsx");
const LABS = ["enzyme_lab", "photosynthesis_lab", "osmosis_lab", "food_tests_lab", "transpiration_lab", "respiration_lab"];

test("every lab has a hook and an explanation, and the explanation is the longer film", () => {
  for (const key of LABS) {
    const hook = scriptFor(key);
    const explanation = explanationFor(key);
    assert.ok(hook, `${key} has no hook`);
    assert.ok(explanation, `${key} has no explanation`);
    assert.ok(explanation.beats.length >= 4, `${key}'s explanation needs real beats`);
    assert.ok(
      explanation.seconds > hook.seconds,
      `${key}'s explanation should be longer than the 80-second hook`
    );
    for (const beat of explanation.beats) assert.match(beat.at, /^\d+-\d+s$/);
    assert.ok(explanation.title.length > 3);
  }
  assert.deepEqual(Object.keys(DODO_EXPLANATIONS).sort(), [...LABS].sort());
  assert.deepEqual(Object.keys(DODO_SCRIPTS).sort(), [...LABS].sort());
});

test("the explanation slot does not exist before the first attempt", () => {
  assert.equal(explanationVisible("enzyme_lab", { ran: false }), false);
  assert.equal(explanationVisible("enzyme_lab", {}), false);
  assert.equal(explanationVisible("enzyme_lab", { ran: true }), true);
  assert.equal(explanationVisible("nope", { ran: true }), false);
});

test("the transcript follows the film, and the hook rule stands while there is no film", () => {
  const hook = scriptFor("enzyme_lab");
  assert.equal(transcriptBeats(hook, { hasFilm: false, unlocked: false }).length, 1, "locked hook shows the opening line");
  assert.equal(transcriptBeats(hook, { hasFilm: true, unlocked: false }).length, hook.beats.length, "a film carries its own words");
  assert.equal(transcriptBeats(hook, { hasFilm: false, unlocked: true }).length, hook.beats.length);
  assert.deepEqual(transcriptBeats(null), []);
});

test("the skip is a full-size button, not a link or a caption", () => {
  const cls = SLOT.match(/const skipButton =\s*([\s\S]*?);/);
  assert.ok(cls, "the skip has its own button style");
  assert.match(cls[1], /h-11/, "the skip is button height");
  assert.match(cls[1], /px-4/, "the skip is a real button, with padding");
  assert.doesNotMatch(cls[1], /underline|text-\[1[01]px\]/, "the skip is not a link or a small print line");
  assert.match(SLOT, /<SkipForward/, "the skip carries the same icon language as the rest of the lab");
});

test("the skip sits in Dodo's own row, before the film, and renders in every state", () => {
  const headerRow = SLOT.indexOf("{onContinue && (");
  const film = SLOT.indexOf("<SlotBody");
  assert.ok(headerRow > -1, "the skip is rendered in the header row");
  assert.ok(headerRow < film, "the skip comes before the film, so it is reachable without scrolling past it");
  assert.doesNotMatch(
    SLOT.slice(headerRow, film),
    /script\.videoUrl|script\.youtubeUrl/,
    "the skip must not depend on a film existing"
  );
  // The row must not wrap: a button that drops under the title on a 390 phone is the small print
  // the owner rejected, just taller.
  const row = SLOT.slice(Math.max(0, headerRow - 1800), headerRow);
  assert.doesNotMatch(row, /flex-wrap/, "the header row must not wrap");
  assert.match(row, /justify-between/, "Dodo on one side, the skip on the other");
  assert.match(row, /mascot__sprite/, "her face is in the row the skip sits in");
});

test("the YouTube alternative opens in this slot, with no autoplay, and never as an outbound link", () => {
  assert.match(SLOT, /youtube-nocookie\.com\/embed/, "the film plays in the slot");
  assert.match(SLOT, /autoplay=0/, "no autoplay");
  assert.doesNotMatch(SLOT, /<a\s/, "no outbound link in the slot");
  assert.match(SLOT, /getYouTubeId/, "the URL is read with the same helper as the question videos");
});

test("the slot offers a transcript in every state", () => {
  assert.match(SLOT, /Read the transcript/);
  assert.match(SLOT, /transcriptBeats/);
});

test("both experiment pages mount the explanation slot only after a reading exists", () => {
  for (const page of ["src/pages/ExperimentEnzyme.jsx", "src/pages/ExperimentPhotosynthesis.jsx"]) {
    const src = read(page);
    assert.match(src, /explanationFor\(/, `${page} asks for the explanation`);
    const at = src.indexOf('variant="explanation"');
    assert.ok(at > -1, `${page} renders the second slot`);
    const before = src.slice(Math.max(0, at - 260), at);
    assert.match(before, /trials\.length > 0/, `${page} gates the second slot on a first reading`);
  }
});

test("the hook stays reachable after the run", () => {
  // The plan's last column is "Dodo again, unlocked after the run", and the owner asked for the hook
  // to stay reusable too, since it costs nothing. Both pages carry it once a reading exists.
  for (const page of ["src/pages/ExperimentEnzyme.jsx", "src/pages/ExperimentPhotosynthesis.jsx"]) {
    const src = read(page);
    assert.match(src, /Watch the opening film again/, `${page} does not offer the hook again`);
    assert.match(src, /scriptFor\(/, `${page} passes the hook script to that slot`);
    assert.match(src, /continueLabel="Close the film"/, `${page} keeps the skip on the second showing`);
  }
});
