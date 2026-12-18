// tests/labAnswer.test.mjs
// node --test tests/labAnswer.test.mjs
//
// The seam a lab writes through. A lab's mark is not a lab mark: it is an ordinary user_answers row,
// and the dashboard and planner read those rows joined to their question. These tests pin the row
// the lab would write, and pin that the reader can still see its topic, because an answer whose
// question has no topic lands on the dashboard and never reaches the plan.

import test from "node:test";
import assert from "node:assert/strict";

import { labAnswerProblem, labAnswerRow, unknownRowFields, MARKING_STATUS } from "../src/lib/labAnswer.js";
import { ANSWER_SELECT } from "../src/lib/answerSelect.js";

// The enzyme lab's anchor row, as the service role reports it.
const ANCHOR = {
  id: "58bc63f7-a856-483e-9239-2129703b105c",
  source_code: "0610_s22_61_q1_avi",
  board: "cambridge_0610",
  paper: "paper_6",
  topic_id: 5,
  max_marks: 1,
  format: "complete_table",
};

const USER = "00000000-0000-0000-0000-000000000001";

test("the row a lab writes is the row the dashboard reads", () => {
  const row = labAnswerRow({ userId: USER, question: ANCHOR, marks: 1, answerText: "lid" });
  assert.equal(row.user_id, USER);
  assert.equal(row.question_id, ANCHOR.id);
  assert.equal(row.marks_awarded, 1);
  assert.equal(row.is_correct, true);
  assert.equal(row.marking_status, MARKING_STATUS.auto);
  assert.equal(row.answer_text, "lid");
  // Nothing the reader cannot see: every field is a user_answers column.
  assert.deepEqual(unknownRowFields(row), []);
});

test("the reader's select carries the topic through the question join", () => {
  assert.match(ANSWER_SELECT, /question:questions\([^)]*topic_id/);
  assert.match(ANSWER_SELECT, /question_id/);
  assert.match(ANSWER_SELECT, /marks_awarded/);
});

test("a question with no topic is refused, not written half-working", () => {
  const noTopic = { ...ANCHOR, topic_id: null };
  assert.match(labAnswerProblem({ userId: USER, question: noTopic }), /no topic/);
  assert.throws(() => labAnswerRow({ userId: USER, question: noTopic, marks: 1 }), /never reach the revision plan/);
});

test("no signed-in student and no question are both refused with a reason", () => {
  assert.match(labAnswerProblem({ userId: null, question: ANCHOR }), /signed in/);
  assert.match(labAnswerProblem({ userId: USER, question: null }), /did not load/);
});

test("marks are clamped to the question's own maximum", () => {
  assert.equal(labAnswerRow({ userId: USER, question: ANCHOR, marks: 5 }).marks_awarded, 1);
  assert.equal(labAnswerRow({ userId: USER, question: ANCHOR, marks: -3 }).marks_awarded, 0);
  assert.equal(labAnswerRow({ userId: USER, question: ANCHOR, marks: 0 }).is_correct, false);
});

test("both labs declare the anchor question they end in", async () => {
  const { EXPERIMENT } = await import("../src/lib/experiments.js");
  const { PHOTO_EXPERIMENT } = await import("../src/lib/photosynthesis.js");
  for (const lab of [EXPERIMENT, PHOTO_EXPERIMENT]) {
    assert.match(lab.anchor?.questionId ?? "", /^[0-9a-f-]{36}$/, `${lab.id} has no anchor id`);
    assert.ok(String(lab.anchor?.code ?? "").includes("0610"), `${lab.id} has no anchor code`);
  }
});
