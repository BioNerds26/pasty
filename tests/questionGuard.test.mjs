// tests/questionGuard.test.mjs
//
// The guard exists to stop one mistake: a duplicate or excluded question reaching a student because
// is_published was set by accident. These tests pin the filter string, and pin the null branch that
// keeps questions with no qa_status visible.

import test from "node:test";
import assert from "node:assert/strict";

import { NEVER_STUDENT_QA, studentQuestionFilter } from "../src/lib/questionGuard.js";

function fakeQuery() {
  const calls = [];
  return {
    calls,
    or(clause) {
      calls.push(clause);
      return this;
    },
  };
}

test("the guard excludes the two statuses that must never reach a student", () => {
  assert.deepEqual(NEVER_STUDENT_QA, ["archived_duplicate", "excluded_outside_bank_do_not_publish"]);
  const q = fakeQuery();
  studentQuestionFilter(q);
  assert.equal(q.calls.length, 1);
  assert.match(q.calls[0], /archived_duplicate/);
  assert.match(q.calls[0], /excluded_outside_bank_do_not_publish/);
});

test("a row with no qa_status is still allowed through", () => {
  const q = fakeQuery();
  studentQuestionFilter(q);
  assert.match(q.calls[0], /qa_status\.is\.null/);
});

test("it is an or, not a plain not-in, because not-in drops nulls", () => {
  const q = fakeQuery();
  studentQuestionFilter(q);
  assert.ok(q.calls[0].startsWith("qa_status.is.null,"));
});
