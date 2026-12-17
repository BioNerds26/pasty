// tests/mascotStudyLine.test.mjs
// node --test tests/mascotStudyLine.test.mjs
//
// Dodo names the chapter the dashboard and the Plan page name, and she gets it from weakestChapter()
// in src/lib/nextStudy.js. She used to read public.topic_mastery, which scores an answer on
// is_correct alone, so a written answer that earned part of the marks counted as wrong, and it has
// no evidence bar of its own. These cases pin the source she reads and the sentence a student gets
// on either side of the evidence bar.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { mascotLine } from "../src/lib/mascot.js";
import { WEAK_ACCURACY, weakChapterFor } from "../src/lib/mascotWeak.js";
import { MIN_CHAPTER_EVIDENCE, weakestChapter } from "../src/lib/nextStudy.js";

// The loader and the rule it asks: the weakest-chapter read lives in mascotWeak.js so it can be
// tested without a Supabase client, and both files are scanned together.
const facts = [
  readFileSync(new URL("../src/lib/mascotFacts.js", import.meta.url), "utf8"),
  readFileSync(new URL("../src/lib/mascotWeak.js", import.meta.url), "utf8"),
].join("\n");

const BOARD = "cambridge_0610";

function topic(id, title) {
  return { id, title, board: BOARD, chapter_number: id };
}

// A stats object shaped exactly as computeStats() returns it.
function statsFor(chapters) {
  const byTopic = chapters.map((c, i) => ({
    topic: topic(i + 1, c.title),
    attempts: c.attempts,
    accuracy: c.accuracy,
    marks: 0,
    maxMarks: 0,
    adjusted: c.adjusted ?? c.accuracy,
    lastAt: "2026-12-17T10:00:00Z",
  }));
  return { attempts: byTopic.reduce((n, c) => n + c.attempts, 0), byTopic };
}

const topicsOf = (stats) => stats.byTopic.map((c) => c.topic);

test("she reads weakestChapter and no longer queries topic_mastery", () => {
  assert.match(facts, /import \{ weakestChapter \} from "\.\/nextStudy(\.js)?"/);
  assert.equal(/from\("topic_mastery"\)/.test(facts), false, "the topic_mastery query is gone");
});

test("a thin student has no chapter named, so she falls back to the questions they missed", () => {
  const stats = statsFor([
    { title: "Enzymes", attempts: 3, accuracy: 0 },
    { title: "Drugs", attempts: 2, accuracy: 0 },
  ]);
  assert.ok(MIN_CHAPTER_EVIDENCE > 3, "three answers is still below the bar");
  assert.equal(weakestChapter(stats, topicsOf(stats), BOARD), null, "no chapter may be called weakest");
  assert.equal(mascotLine({ attempts: 5, weak: null, missed: 2 }), null, "and two missed is not worth a sentence");
  assert.equal(
    mascotLine({ attempts: 5, weak: null, missed: 4 }).text,
    "4 questions you missed are waiting.",
  );
});

test("once a chapter has the evidence, the number she says is the marks-based one", () => {
  const stats = statsFor([{ title: "Enzymes", attempts: 6, accuracy: 58 }]);
  const weak = weakestChapter(stats, topicsOf(stats), BOARD);
  assert.equal(weak.topic.title, "Enzymes");
  const line = mascotLine({
    attempts: 6,
    weak: { topicId: weak.topic.id, title: weak.topic.title, accuracy: Math.round(weak.accuracy), toFix: 2 },
  });
  assert.equal(line.text, "Enzymes is your weakest, 58%. 2 questions there to fix.");
  assert.equal(line.href, `/practice/session?mode=classified&topic=${weak.topic.id}`);
});

test("a judged chapter comes before a thin one, whatever their scores", () => {
  const stats = statsFor([
    { title: "Drugs", attempts: 2, accuracy: 0 },
    { title: "Enzymes", attempts: 6, accuracy: 70 },
  ]);
  assert.equal(weakestChapter(stats, topicsOf(stats), BOARD).topic.title, "Enzymes");
});

// ---------- her own bar for speaking: at 80 per cent or above she says nothing ----------

test("a chapter at exactly 80 per cent is not named, and one at 79 is", () => {
  const at80 = statsFor([{ title: "Enzymes", attempts: 6, accuracy: 80 }]);
  assert.equal(weakChapterFor(at80, topicsOf(at80), BOARD), null, "80 per cent is good enough to stay quiet");

  const at79 = statsFor([{ title: "Enzymes", attempts: 6, accuracy: 79 }]);
  const weak = weakChapterFor(at79, topicsOf(at79), BOARD);
  assert.equal(weak?.topic?.title, "Enzymes");
  assert.equal(weak.accuracy, 79, "the number she would say");
});

test("the bar is on the number she says, so a chapter that reads 80 is quiet", () => {
  const at795 = statsFor([{ title: "Enzymes", attempts: 6, accuracy: 79.5 }]);
  assert.equal(weakChapterFor(at795, topicsOf(at795), BOARD), null, "79.5 rounds to 80, so she says nothing");
});

test("with nothing worth naming she falls back to the questions that were missed", () => {
  const at90 = statsFor([{ title: "Enzymes", attempts: 6, accuracy: 90 }]);
  assert.equal(weakChapterFor(at90, topicsOf(at90), BOARD), null);
  assert.equal(mascotLine({ attempts: 6, weak: null, missed: 0 }), null, "and with nothing missed, silence");
});
