// tests/nextStudy.test.mjs
// node --test tests/nextStudy.test.mjs
//
// One answer to "what should this student study next". The cases below are the live rows that
// made this necessary: student 7e1d79d6 has 164 answers across 12 chapters, and on one screen
// the chapter card called Drugs weakest (0%, 2 answers) while the today card and the Plan page
// planned Enzymes (25%, 7 answers). Both numbers are real; only one of them may be called weakest.

import test from "node:test";
import assert from "node:assert/strict";

import {
  MIN_CHAPTER_EVIDENCE,
  rankedChapters,
  studyFocus,
  todayPlan,
  weakestChapter,
} from "../src/lib/nextStudy.js";
import { rankChapters } from "../src/lib/planner.js";

const board = "cambridge_0610";

const topic = (id, chapter_number, title) => ({ id, chapter_number, title, board });

// The two chapters that disagreed, with the numbers the database holds today.
const topics = [
  topic(5, 5, "Enzymes"),
  topic(15, 15, "Drugs"),
  topic(11, 11, "Gas exchange in humans"),
  topic(1, 1, "Characteristics and classification of living organisms"),
];

const chapter = (t, attempts, accuracy, adjusted) => ({
  topic: t,
  attempts,
  accuracy,
  adjusted,
  marks: 0,
  maxMarks: 0,
});

const stats = {
  attempts: 164,
  byTopic: [
    chapter(topics[0], 7, 25, 34.0), // Enzymes: 25% over 7 answers
    chapter(topics[1], 2, 0, 35.0), // Drugs: 0% over 2 answers, lifted by the prior
    chapter(topics[2], 1, 100, 80.0),
    chapter(topics[3], 93, 69, 69.4),
  ],
};

test("the weakest chapter is the one with evidence behind it", () => {
  const weakest = weakestChapter(stats, topics, board);
  assert.equal(weakest.topic.title, "Enzymes", "Drugs at 0% on 2 answers is not the weakest chapter");
  assert.equal(weakest.accuracy, 25);
});

test("the raw percentage alone would have named a different chapter", () => {
  const rawLowest = [...stats.byTopic].sort((a, b) => a.accuracy - b.accuracy)[0];
  assert.equal(rawLowest.topic.title, "Drugs", "this is the order the chapter card used to show");
  assert.notEqual(rawLowest.topic.title, weakestChapter(stats, topics, board).topic.title);
});

test("a chapter with fewer answers than the evidence bar is never named", () => {
  assert.equal(MIN_CHAPTER_EVIDENCE, 5);
  const thin = { attempts: 9, byTopic: [chapter(topics[1], 2, 0, 35.0)] };
  assert.equal(weakestChapter(thin, topics, board), null);
});

test("the ranking the plan uses and the ranking weakestChapter returns are the same order", () => {
  const { attempted } = rankChapters(stats, topics, board);
  assert.deepEqual(
    attempted.map((c) => c.topic.title),
    ["Enzymes", "Drugs", "Characteristics and classification of living organisms", "Gas exchange in humans"]
  );
});

test("today without a study plan is day 1 of the adaptive plan", () => {
  const day = todayPlan({ stats, topics, board });
  assert.equal(day.source, "adaptive");
  assert.equal(day.chapter.topic.title, "Enzymes", "the today card names the chapter the plan names");
});

test("today with a study plan is the day the student's own schedule says", () => {
  const settings = {
    board,
    school: [],
    lessons: [],
    exams: [],
    current_unit: 3,
    unit_started_on: "2026-12-17",
    days_per_unit: 7,
    weekly_quiz: { enabled: false, day: 6, topic_id: 5 },
  };
  const day = todayPlan({ stats, topics, board, settings, now: new Date(2026, 11, 17) });
  assert.equal(day.source, "schedule");
  // The student is on unit 3 of 4 (chapters 1, 5, 11, 15), so today is chapter 11, not the
  // weakest chapter: a personal plan answers "where am I in the syllabus", not "what is weakest".
  assert.equal(day.unit.label, "11. Gas exchange in humans");
});

test("nothing to show yet is null, not a guess", () => {
  assert.equal(todayPlan({ stats: { attempts: 2, byTopic: [] }, topics, board }), null);
  assert.equal(weakestChapter(null, topics, board), null);
});

test("the today card is titled with the chapter its own Start button opens", () => {
  // Final week: the schedule has no learn session, so the title must not name the syllabus unit.
  const settings = {
    board,
    school: [],
    lessons: [],
    exams: [{ date: "2026-12-23", label: "paper 4" }],
    current_unit: 3,
    unit_started_on: "2026-11-01",
    days_per_unit: 7,
    weekly_quiz: { enabled: false, day: 6, topic_id: 5 },
  };
  const day = todayPlan({ stats, topics, board, settings, now: new Date(2026, 11, 17) });
  assert.equal(day.phase, "final");
  assert.equal(day.unit.label, "5. Enzymes", "the first session is revision of the weakest chapter");
  assert.match(day.primaryLink, /topic=5/);
});

test("a chapter with too few answers is listed after the ones we can judge", () => {
  const thin = { attempts: 22, byTopic: [chapter(topics[1], 2, 0, 20.0), chapter(topics[0], 12, 45, 50.0)] };
  const order = rankedChapters(thin, topics, board).map((c) => c.topic.title);
  assert.deepEqual(order, ["Enzymes", "Drugs"], "Drugs has the lower percentage but only 2 answers");
  assert.equal(studyFocus(thin, topics, board)[0].topic.title, "Enzymes", "so the plan starts there");
  assert.equal(weakestChapter(thin, topics, board).topic.title, "Enzymes");
});
