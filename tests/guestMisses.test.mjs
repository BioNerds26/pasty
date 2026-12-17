// tests/guestMisses.test.mjs
// node --test tests/guestMisses.test.mjs
//
// The result screen's "where the marks went" list. It is read off the same answers the dots are read off, so
// these cases pin the two things that can go wrong: a question that was never answered being explained as a
// miss, and a miss being filed under the wrong chapter (or under no chapter when its row has one).

import test from "node:test";
import assert from "node:assert/strict";

import {
  AUTO_MARKED_FORMATS,
  isAutoMarked,
  missRows,
  missesByChapter,
} from "../src/lib/guestResult.js";

const topic = (chapter_number, title) => ({ chapter_number, title });

const questions = [
  {
    id: "q-mcq-right",
    format: "mcq",
    correct_option: "B",
    max_marks: 1,
    paper: 2,
    session: "may_jun",
    year: 2019,
    question_number: 2,
    topic: topic(1, "Characteristics and classification of living organisms"),
  },
  {
    id: "q-mcq-wrong",
    format: "mcq",
    correct_option: "D",
    max_marks: 1,
    paper: 2,
    session: "feb_mar",
    year: 2021,
    question_number: 7,
    topic: topic(2, "Organisation of the organism"),
  },
  {
    id: "q-table-partial",
    format: "complete_table",
    max_marks: 3,
    paper: 3,
    session: "oct_nov",
    year: 2020,
    question_number: 1,
    sub_label: "(b)",
    topic: topic(1, "Characteristics and classification of living organisms"),
  },
  {
    id: "q-written-skipped",
    format: "written",
    max_marks: 4,
    topic: topic(2, "Organisation of the organism"),
  },
];

const answers = [
  { questionId: "q-mcq-right", selected: "B", marks: 1, max: 1, status: "correct", at: Date.now() },
  { questionId: "q-mcq-wrong", selected: "A", marks: 0, max: 1, status: "wrong", at: Date.now() },
  { questionId: "q-table-partial", status: "partial", marks: 2, max: 3, at: Date.now() },
];

test("a question the visitor never answered is not explained as a miss", () => {
  const rows = missRows(questions, answers);
  assert.deepEqual(
    rows.map((r) => r.question.id),
    ["q-mcq-wrong", "q-table-partial"]
  );
});

test("each miss carries the marks the answer recorded and the question row itself", () => {
  const [mcq, table] = missRows(questions, answers);
  assert.equal(mcq.state, "wrong");
  assert.equal(mcq.marks, 0);
  assert.equal(mcq.max, 1);
  assert.equal(mcq.question.correct_option, "D");
  assert.equal(table.state, "partial");
  assert.equal(table.marks, 2);
  assert.equal(table.max, 3);
});

test("a multiple choice answer is checked against the row, not against what was stored", () => {
  // The row was corrected after the visitor answered: the stored "wrong" is no longer the truth.
  const fixed = questions.map((q) => (q.id === "q-mcq-wrong" ? { ...q, correct_option: "A" } : q));
  assert.deepEqual(
    missRows(fixed, answers).map((r) => r.question.id),
    ["q-table-partial"]
  );
});

test("misses are grouped by chapter, earliest chapter first, with the chapter title", () => {
  const groups = missesByChapter(questions, answers);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].chapterNumber, 1);
  assert.equal(groups[0].chapterTitle, "Characteristics and classification of living organisms");
  assert.deepEqual(
    groups[0].misses.map((m) => m.question.id),
    ["q-table-partial"]
  );
  assert.equal(groups[1].chapterNumber, 2);
  assert.deepEqual(
    groups[1].misses.map((m) => m.question.id),
    ["q-mcq-wrong"]
  );
});

test("a question with no chapter is its own group, after the chapters that have one", () => {
  const noChapter = [
    { id: "q-loose", format: "mcq", correct_option: "C", max_marks: 1, topic: null },
    ...questions,
  ];
  const loose = [...answers, { questionId: "q-loose", selected: "A", marks: 0, max: 1, at: Date.now() }];
  const groups = missesByChapter(noChapter, loose);
  assert.equal(groups.length, 3);
  assert.equal(groups[2].chapterNumber, null);
  assert.equal(groups[2].chapterTitle, null);
  assert.deepEqual(
    groups[2].misses.map((m) => m.question.id),
    ["q-loose"]
  );
});

test("nothing to report when every question was fully right", () => {
  assert.deepEqual(missRows(questions, answers.filter((a) => a.questionId !== "q-mcq-wrong" && a.questionId !== "q-table-partial")), []);
  assert.deepEqual(missesByChapter(questions, []), []);
});

test("the five questions are marked by the app: written answers are not in the auto-marked set", () => {
  assert.deepEqual(AUTO_MARKED_FORMATS, ["mcq", "mcq_table", "matching", "tick_table", "complete_table"]);
  assert.equal(isAutoMarked({ format: "written" }), false);
  assert.equal(isAutoMarked({ format: "mcq_table" }), true);
  assert.equal(isAutoMarked(null), false);
});
