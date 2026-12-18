// src/lib/answerSelect.js
//
// What the dashboard and the planner read for every answer, in one place. The topic comes through
// the join to questions(topic_id), which is why a lab's anchor question must have one: see
// src/lib/labAnswer.js.
//
// Kept out of analytics.js so it can be checked without a browser or a Supabase client.
export const ANSWER_SELECT =
  "id, question_id, selected_option, is_correct, marks_awarded, attempted_at, question:questions(board, paper, topic_id, max_marks)";
