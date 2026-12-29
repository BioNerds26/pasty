// tests/guestResults.test.mjs
// node --test tests/guestResults.test.mjs
//
// The guest result card used to be scored by counting questions, and it counted a partly right answer as a
// whole win: a visitor who earned 1 of 3 marks saw a green dot and a point towards the total. These tests pin
// the replacement. The headline still counts questions - the owner chose that, so a weak question does not add
// up into a number that feels like a loss - but a partial is its own state, and an answer that says nothing
// about how the question went can never read as a win.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  cleanGuestAnswer,
  isGuestStatus,
  statusFromMarks,
  summariseGuestSet,
} from "../src/lib/guestResult.js";

const here = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, here), "utf8");

const q = (id, format, max_marks, correct_option = null) => ({ id, format, max_marks, correct_option });
const answer = (id, marks, max, extra = {}) => ({ questionId: id, marks, max, at: 1, ...extra });

// What the card sends now: a status and the mark behind it.
const selfMarked = (id, marks, max) => answer(id, marks, max, { status: statusFromMarks(marks, max) });

const NOW = 1_000_000_000_000;
const YEAR = 14 * 24 * 60 * 60 * 1000;

/* --------------------------- the walk that started this --------------------------- */

// Five questions marked 1/1, 1/3, 0/2, 1/1, 0/1: two fully right, one partly right, two wrong.
// The old screen said 4 / 5 and 80%.
const walk = [
  q("q1", "mcq", 1, "B"),
  q("q2", "complete_table", 3),
  q("q3", "matching", 2),
  q("q4", "tick_table", 1),
  q("q5", "complete_table", 1),
];
const walkAnswers = [
  answer("q1", 1, 1, { status: "correct", selected: "B" }),
  selfMarked("q2", 1, 3),
  selfMarked("q3", 0, 2),
  selfMarked("q4", 1, 1),
  selfMarked("q5", 0, 1),
];

test("the walk reads 2 of 5 questions: two green, one amber, two red", () => {
  const r = summariseGuestSet(walk, walkAnswers);
  assert.equal(r.total, 5);
  assert.equal(r.correct, 2);
  assert.equal(r.percent, 40);
  assert.deepEqual(
    r.rows.map((x) => x.state),
    ["correct", "partial", "wrong", "correct", "wrong"]
  );
  assert.deepEqual(r.counts, { correct: 2, partial: 1, wrong: 2, skipped: 0 });
});

test("a partly right answer is neither a win nor a zero", () => {
  const r = summariseGuestSet([q("q2", "complete_table", 3)], [selfMarked("q2", 1, 3)]);
  assert.equal(r.correct, 0);
  assert.equal(r.counts.partial, 1);
  assert.equal(r.counts.wrong, 0);
  assert.equal(r.percent, 0);
  // the dot can still say how much the question was worth
  assert.equal(r.rows[0].marks, 1);
  assert.equal(r.rows[0].max, 3);
});

test("two partials read as two amber dots and no points", () => {
  const r = summariseGuestSet(walk, [
    walkAnswers[0],
    selfMarked("q2", 1, 3),
    selfMarked("q3", 1, 2),
    walkAnswers[3],
    walkAnswers[4],
  ]);
  assert.equal(r.correct, 2);
  assert.equal(r.counts.partial, 2);
  assert.deepEqual(
    r.rows.map((x) => x.state),
    ["correct", "partial", "partial", "correct", "wrong"]
  );
});

/* ------------------------------ both ends of the range ------------------------------ */

const five = [
  q("a", "mcq", 1, "A"),
  q("b", "mcq_table", 1, "C"),
  q("c", "tick_table", 2),
  q("d", "complete_table", 2),
  q("e", "matching", 1),
];

test("a clean run reads 5 of 5", () => {
  const r = summariseGuestSet(five, [
    answer("a", 1, 1, { status: "correct", selected: "A" }),
    answer("b", 1, 1, { status: "correct", selected: "C" }),
    selfMarked("c", 2, 2),
    selfMarked("d", 2, 2),
    selfMarked("e", 1, 1),
  ]);
  assert.equal(r.correct, 5);
  assert.equal(r.total, 5);
  assert.equal(r.percent, 100);
  assert.deepEqual(r.counts, { correct: 5, partial: 0, wrong: 0, skipped: 0 });
});

test("an empty run reads 0 of 5", () => {
  const r = summariseGuestSet(five, [
    answer("a", 0, 1, { status: "wrong", selected: "D" }),
    answer("b", 0, 1, { status: "wrong", selected: "A" }),
    selfMarked("c", 0, 2),
    selfMarked("d", 0, 2),
    selfMarked("e", 0, 1),
  ]);
  assert.equal(r.correct, 0);
  assert.equal(r.total, 5);
  assert.equal(r.percent, 0);
  assert.deepEqual(r.counts, { correct: 0, partial: 0, wrong: 5, skipped: 0 });
});

/* ------------------------------ the two old defects ------------------------------ */

test("the old \"done\" placeholder cannot read as a win", () => {
  // What line 235 used to write: a word, no outcome. It is not an answer, so the question reads as not answered.
  assert.equal(cleanGuestAnswer({ questionId: "a", selected: "done", at: NOW }, NOW, YEAR), null);
  // And if such a record reaches the summary anyway, it is not a win either.
  const r = summariseGuestSet([q("a", "complete_table", 2)], [{ questionId: "a", selected: "done", at: 1 }]);
  assert.equal(r.correct, 0);
  assert.notEqual(r.rows[0].state, "correct");
});

test("a status word with no mark still reads honestly", () => {
  const r = summariseGuestSet([q("a", "complete_table", 2)], [{ questionId: "a", status: "partial", at: 1 }]);
  assert.equal(r.rows[0].state, "partial");
  assert.equal(r.rows[0].marks, null);
  assert.equal(r.correct, 0);
});

test("multiple choice is re-checked against the row, not trusted", () => {
  // A row corrected after the visitor answered must not keep paying them for the old key.
  const r = summariseGuestSet(
    [q("a", "mcq", 1, "A")],
    [{ questionId: "a", status: "correct", marks: 1, max: 1, selected: "B", at: 1 }]
  );
  assert.equal(r.correct, 0);
  assert.equal(r.rows[0].state, "wrong");
});

/* --------------------- a set saved before marks were recorded --------------------- */

test("an older record still says how each question went", () => {
  // The shape that is already in visitors' browsers: { questionId, selected, at }, where selected is the status
  // word for a self-marked question and the option key for multiple choice.
  const older = [
    cleanGuestAnswer({ questionId: "a", selected: "B", at: NOW }, NOW, YEAR),
    cleanGuestAnswer({ questionId: "b", selected: "partial", at: NOW }, NOW, YEAR),
    cleanGuestAnswer({ questionId: "c", selected: "wrong", at: NOW }, NOW, YEAR),
  ];
  assert.deepEqual(
    older.map((a) => a.status ?? null),
    [null, "partial", "wrong"]
  );
  assert.equal(older[0].selected, "B", "the option key survives for the row check");

  const r = summariseGuestSet(
    [q("a", "mcq", 1, "B"), q("b", "complete_table", 2), q("c", "matching", 1)],
    older
  );
  assert.equal(r.correct, 1);
  assert.deepEqual(
    r.rows.map((x) => x.state),
    ["correct", "partial", "wrong"]
  );
  assert.equal(r.rows[0].marks, null, "no mark was ever recorded, so none is invented");
});

test("an answer too old to trust is dropped", () => {
  assert.equal(cleanGuestAnswer({ questionId: "a", selected: "B", at: NOW - YEAR - 1 }, NOW, YEAR), null);
});

/* ------------------------------ the wiring, pinned in source ------------------------------ */

test("the results screen counts questions and shows a partial dot", () => {
  const src = read("src/pages/GuestPractice.jsx");
  assert.match(src, /summariseGuestSet\(questions/, "the result block must use the summary");
  assert.match(src, /% correct/, "the percentage is questions-based");
  assert.doesNotMatch(src, /accuracy/, "the old question-based accuracy line is gone");
  assert.doesNotMatch(src, /\|\| "done"/, "the \"done\" placeholder must not come back");
  assert.match(src, /bg-amber-400/, "a partial dot has its own colour");
});

test("the decision-moment button says Start your journey, once", () => {
  const src = read("src/pages/GuestPractice.jsx");
  assert.equal((src.match(/Start your journey/g) ?? []).length, 1);
  // the utility moments are untouched: the "free questions are being added" notice keeps its plain wording
  assert.match(src, /Create a free account/);
});

test("every answer the card reports carries its mark", () => {
  const src = read("src/components/QuestionCard.jsx");
  const calls = src.match(/onAnswered\(question\.id,[^;]*\);/g) ?? [];
  assert.equal(
    calls.length,
    12,
    "twelve places report an answer: eight auto-marked formats (mcq, tick_table, matching, complete_table, label_diagram, distinct_answers, numeric, comparison), the two self-mark paths (submitSelfMark, confirmScore), and the two rule-marked kinds added for Cambridge Paper 4 (bank selection, equation)"
  );
  for (const call of calls) {
    assert.match(call, /\{\s*marks[,:].*max:/, `no marks payload in: ${call}`);
  }
});

test("guest storage keeps its key: the older records are still readable", () => {
  const src = read("src/lib/guest.js");
  assert.match(src, /export const GUEST_KEY = "pasty_guest_v1"/, "the key does not move");
  assert.match(src, /cleanGuestAnswers\(list, now, GUEST_MAX_AGE_MS, MAX_ENTRIES\)/);
  assert.equal(isGuestStatus("partial"), true);
  assert.equal(isGuestStatus("done"), false);
});
