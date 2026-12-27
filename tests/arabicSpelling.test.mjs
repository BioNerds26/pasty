// Arabic spelling guard.
//
// The same Arabic words are retyped in every lab's script and in every prediction: بنفسجي، أسود،
// أزرق، أحمر، أخضر، برتقالي، راسب، محلول. Two of them went out missing a letter ("بفسجي",
// "اسود") because the word was typed fresh each time. A full spell checker is out of scope; this
// catches the failure that actually happened: a recurring lab word written one letter short.
//
// It reads every source file that carries Arabic, pulls out the Arabic tokens, and fails when a
// token is exactly one deletion away from a word on the list without being that word.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// The words a student reads on the bench, in the prediction or in Dodo's mouth, spelled as they
// must appear. Add to this list when a new lab word starts repeating.
const WORDS = [
  "بنفسجي",
  "أسود",
  "أزرق",
  "أحمر",
  "أخضر",
  "برتقالي",
  "راسب",
  "محلول",
  "مستحلب",
  "سكروز",
  "نشا",
  "بروتين",
  "دهون",
  "جلوكوز",
  "بطاطس",
  "أصفر",
  "بني",
  "طوبي",
];

// Words that are only ever wrong this way: the unhamzated spelling of a word that takes one, and
// the two that actually shipped short. Matched as whole tokens.
const NEVER = ["اسود", "ازرق", "احمر", "اخضر", "اصفر", "بفسجي", "برتقالي", "مسحلب", "مستحلب"];

const ARABIC = /[\u0600-\u06FF]/;

function sourceFiles(dir, found = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sourceFiles(path, found);
    else if (/\.(js|jsx|mjs)$/.test(name)) found.push(path);
  }
  return found;
}

// Every Arabic token in the file, with the line it sits on. Hyphenated compounds are split, so
// "أزرق-أسود" checks as two words.
function arabicTokens(text) {
  const out = [];
  text.split("\n").forEach((line, index) => {
    if (!ARABIC.test(line)) return;
    for (const raw of line.match(/[\u0600-\u06FF\u0750-\u077F]+(?:-[\u0600-\u06FF]+)*/g) || []) {
      for (const token of raw.split("-")) {
        if (token) out.push({ token, line: index + 1 });
      }
    }
  });
  return out;
}

// True when one letter was dropped: deleting a single character of `token` gives `word`.
function oneDeletionApart(token, word) {
  // Short words collide with ordinary Arabic ("لو" sits one letter from "لون"), so the deletion
  // check only runs on words long enough to be unambiguous.
  if (token.length < 4 || word.length < 4) return false;
  if (token === word || Math.abs(token.length - word.length) !== 1) return false;
  for (let i = 0; i < word.length; i += 1) {
    if (word.slice(0, i) + word.slice(i + 1) === token) return true;
  }
  return false;
}

test("no lab word is written a letter short anywhere in the source", () => {
  const problems = [];
  for (const file of sourceFiles("src")) {
    for (const { token, line } of arabicTokens(readFileSync(file, "utf8"))) {
      if (WORDS.includes(token)) continue;
      if (NEVER.includes(token)) problems.push(`${file}:${line} "${token}" is a known misspelling`);
      const near = WORDS.find((word) => oneDeletionApart(token, word));
      if (near) problems.push(`${file}:${line} "${token}" is missing a letter from "${near}"`);
    }
  }
  assert.deepEqual(problems, [], problems.join("\n"));
});

test("the lab scripts and predictions carry no Arabic at all", () => {
  // The labs moved to English on 27 December 2026, so these two files are outside this guard: any
  // Arabic that appears in them is a leftover, not a word to spell-check.
  for (const file of ["src/lib/labPrediction.js", "src/lib/labScript.js"]) {
    assert.ok(!ARABIC.test(readFileSync(file, "utf8")), `${file} still carries Arabic`);
  }
});
