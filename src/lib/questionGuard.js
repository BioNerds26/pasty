// src/lib/questionGuard.js
//
// The one mistake that would put the wrong questions in front of a student.
//
// is_published is the gate, and qa_status is a note: a published row can legitimately carry a status
// that reads like it should have held it back. But the unpublished pile holds rows marked
// archived_duplicate and excluded_outside_bank_do_not_publish, and a bulk publish or a bad import
// that set is_published by mistake would put duplicates in front of students. So every query that
// hands questions to a student carries this as well as is_published.
//
// The null branch is not decoration. `qa_status not in (...)` is NULL for a row with no status, and
// SQL drops a row whose predicate is NULL, so the plain form would hide every question that was never
// through QA at all. That is why this is an or of "no status" with "not one of these".
export const NEVER_STUDENT_QA = ["archived_duplicate", "excluded_outside_bank_do_not_publish"];

export function studentQuestionFilter(query) {
  return query.or(`qa_status.is.null,qa_status.not.in.(${NEVER_STUDENT_QA.join(",")})`);
}
