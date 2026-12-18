// src/lib/labAnswer.js
//
// The seam between a lab and the rest of the product.
//
// A lab ends in one real past-paper question. The mark it earns is not a lab mark: it is an ordinary
// user_answers row, the same row a practice answer writes, so the dashboard and the revision plan
// read it with no separate plumbing. This module is the one place that row is built, so the lab and
// the practice session cannot drift apart.
//
// The guard matters more than the builder. The dashboard and the planner reach a question's topic
// through the join to questions(topic_id); an answer whose question has no topic is counted on the
// dashboard and never reaches the plan, which looks like working and is not. So a lab whose anchor
// question has no topic fails here, loudly, instead of quietly half-working.

export const MARKING_STATUS = {
  auto: "auto_marked",
  self: "self_marked",
};

// The columns an answer row may carry. Kept next to the builder so a new field is added in one place.
const ROW_FIELDS = [
  "user_id",
  "question_id",
  "selected_option",
  "answer_text",
  "is_correct",
  "marks_awarded",
  "marking_status",
  "time_spent_seconds",
  "hints_used",
  "video_watched",
];

export function labAnswerProblem({ userId, question } = {}) {
  if (!userId) return "no student is signed in, so the answer cannot be saved";
  if (!question?.id) return "the anchor question did not load";
  if (question.topic_id === null || question.topic_id === undefined) {
    return `the anchor question ${question.source_code ?? question.id} has no topic, so its mark would never reach the revision plan`;
  }
  return "";
}

// The row a lab writes when its question is marked. Shaped exactly like the practice session's row:
// the same columns, the same marking status, the same marks.
export function labAnswerRow({
  userId,
  question,
  marks = 0,
  max = null,
  answerText = null,
  selectedOption = null,
  markingStatus = MARKING_STATUS.auto,
  seconds = null,
} = {}) {
  const problem = labAnswerProblem({ userId, question });
  if (problem) throw new Error(`lab answer: ${problem}`);

  const maxMarks = Number(max ?? question.max_marks) > 0 ? Number(max ?? question.max_marks) : 1;
  const awarded = Math.max(0, Math.min(maxMarks, Number(marks) || 0));

  const row = {
    user_id: userId,
    question_id: question.id,
    is_correct: awarded >= maxMarks,
    marks_awarded: awarded,
    marking_status: markingStatus,
  };
  if (selectedOption !== null) row.selected_option = selectedOption;
  if (answerText !== null) row.answer_text = answerText;
  if (Number.isFinite(seconds)) row.time_spent_seconds = Math.round(seconds);
  return row;
}

// A row is only useful if the reader can see all of it. Used by the tests, and by anything that
// wants to check a row before it is written.
export function unknownRowFields(row = {}) {
  return Object.keys(row).filter((key) => !ROW_FIELDS.includes(key));
}
