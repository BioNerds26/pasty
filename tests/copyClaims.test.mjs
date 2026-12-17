// tests/copyClaims.test.mjs
// node --test tests/copyClaims.test.mjs
//
// The video claim. Pasty has a video explanation on a small share of its questions, and the old
// copy said "a video walkthrough for every one" on the landing page, "on every question" in the
// welcome card and the upgrade list, and "for every missed question" in the parent report. A
// student who signs up on that sentence and finds no video has been sold something.
//
// So: a video is on selected questions, the mark scheme is on every written question, and "every"
// never appears next to video. This test fails if it comes back.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as CLAIMS from "../src/lib/copyClaims.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BANNED = [/every question/i, /every one/i, /every missed/i, /all questions/i, /each question/i];

test("no exported string puts 'every' next to a video", () => {
  for (const [name, value] of Object.entries(CLAIMS)) {
    if (typeof value !== "string" || !/video/i.test(value)) continue;
    for (const banned of BANNED) {
      assert.doesNotMatch(value, banned, `${name} claims too much: ${banned}`);
    }
  }
});

test("the copy still says videos exist, on selected questions", () => {
  assert.match(CLAIMS.VIDEO_SELECTED, /selected questions/);
  assert.match(CLAIMS.VIDEO_FEATURE_TEXT, /video explanation/i);
  assert.match(CLAIMS.VIDEO_PLAN_ITEM, /video/i);
  assert.match(CLAIMS.WELCOME_VIDEO_TEXT, /mark scheme/i);
});

test("the mark scheme claim is scoped to written questions", () => {
  assert.match(CLAIMS.SCHEME_EVERY, /every written question/);
});

test("no line of the app promises a video on every question", () => {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(jsx?|html)$/.test(entry.name)) files.push(full);
    }
  };
  walk(path.join(ROOT, "src"));
  files.push(path.join(ROOT, "index.html"));

  const offences = [];
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    text.split("\n").forEach((line, i) => {
      if (!/video/i.test(line)) return;
      for (const banned of BANNED) {
        if (banned.test(line)) offences.push(`${path.relative(ROOT, file)}:${i + 1} ${banned} :: ${line.trim().slice(0, 120)}`);
      }
    });
  }
  assert.deepEqual(offences, []);
});

test("the four sentences the audit found are gone", () => {
  const gone = [
    "with a video walkthrough for every one",
    "Video explanations on every question",
    "for every missed question",
    "Master IGCSE Biology with Video-Guided Past Papers",
  ];
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(jsx?|html)$/.test(entry.name)) files.push(full);
    }
  };
  walk(path.join(ROOT, "src"));
  files.push(path.join(ROOT, "index.html"));
  const all = files.map((f) => fs.readFileSync(f, "utf8")).join("\n");
  for (const phrase of gone) assert.equal(all.includes(phrase), false, `still there: ${phrase}`);
});
