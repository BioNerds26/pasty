// tests/practiceSession.test.mjs
// node --test tests/practiceSession.test.mjs
//
// The session a student leaves and comes back to. These tests cover the part that decides what is
// kept and what is offered back: the row the server stores, the session the app reads, which copy
// wins when both exist, and the case the whole feature exists for - an answer typed but never
// submitted.

import test from "node:test";
import assert from "node:assert/strict";

import {
  draftHasContent,
  fromSessionRow,
  isResumable,
  newerOf,
  normaliseSession,
  savedAgo,
  toSessionRow,
  unsubmittedCount,
} from "../src/lib/practiceSession.js";

const USER = "8f14e45f-ceea-467f-a1e2-0b1f6f9d6a11";

// Two answered, a third typed but not submitted, and the student stopped on question 3.
const leftMidway = {
  sessionTitle: "Chapter 5 · Enzymes",
  questionIds: ["q1", "q2", "q3", "q4"],
  currentIndex: 2,
  answers: { q1: "correct", q2: "partial" },
  drafts: {
    q1: { text: "starch is broken down", revealed: true },
    q2: { text: "amylase" },
    q3: { text: "the enzyme denatures above 60 degrees" },
  },
  mode: "classified",
  style: "tutor",
  board: "cambridge",
  secondsUsed: null,
  updatedAt: Date.parse("2026-12-17T08:00:00Z"),
};

test("a session left midway keeps its place and its unsent answer", () => {
  const session = normaliseSession(leftMidway);
  assert.equal(session.currentIndex, 2);
  assert.equal(session.drafts.q3.text, "the enzyme denatures above 60 degrees");
  assert.equal(unsubmittedCount(session), 1); // q3 is typed and not answered; q1 and q2 are done
  assert.equal(isResumable(session, "cambridge"), true);
});

test("the row sent to the server, and the session read back from it, are the same session", () => {
  const row = toSessionRow(USER, leftMidway);
  assert.equal(row.user_id, USER);
  assert.equal(row.title, leftMidway.sessionTitle);
  assert.deepEqual(row.question_ids, leftMidway.questionIds);
  assert.equal(row.current_index, 2);
  assert.equal(row.seconds_used, null);

  const back = fromSessionRow(row);
  assert.deepEqual(back, normaliseSession(leftMidway));
});

test("a row the server returns for a damaged or empty session is not offered", () => {
  assert.equal(fromSessionRow({ question_ids: [], title: "x", board: "cambridge" }), null);
  assert.equal(fromSessionRow(null), null);
  assert.equal(fromSessionRow({ question_ids: null }), null);
  assert.equal(isResumable(fromSessionRow({ question_ids: [] }), "cambridge"), false);
});

test("a question opened but not answered is not counted as an unfinished answer", () => {
  assert.equal(draftHasContent({ revealed: true }), false);
  assert.equal(draftHasContent({ startedAt: 1797497471295 }), false); // opened and left, nothing in it
  assert.equal(draftHasContent({ revealed: true, selfMarks: 2 }), false);
  assert.equal(draftHasContent({ text: "   " }), false);
  assert.equal(draftHasContent({ text: "denatures" }), true);
  assert.equal(draftHasContent({ selected: "B" }), true);
  assert.equal(draftHasContent({ tickTableSelected: { r1: true } }), true);
  assert.equal(draftHasContent(undefined), false);

  const session = normaliseSession({
    ...leftMidway,
    drafts: {
      q1: { text: "done" },
      q2: { revealed: true, startedAt: 1 },
      q3: { text: "denatures" },
      q4: { startedAt: 2 },
    },
  });
  assert.equal(unsubmittedCount(session), 1); // q2 was only opened
});

test("a session belongs to one exam board", () => {
  const session = normaliseSession(leftMidway);
  assert.equal(isResumable(session, "edexcel"), false);
  assert.equal(isResumable(session, "cambridge"), true);
});

test("a finished session is not offered, even if its row was never deleted", () => {
  const finished = normaliseSession({
    ...leftMidway,
    answers: { q1: "correct", q2: "partial", q3: "wrong", q4: "correct" },
  });
  assert.equal(isResumable(finished, "cambridge"), false);
});

test("the newer copy wins: the laptop offers what the phone saved later", () => {
  const phone = normaliseSession({ ...leftMidway, updatedAt: 2000, currentIndex: 3 });
  const laptop = normaliseSession({ ...leftMidway, updatedAt: 1000, currentIndex: 1 });
  assert.equal(newerOf(laptop, phone).currentIndex, 3);
  assert.equal(newerOf(phone, laptop).currentIndex, 3);
  assert.equal(newerOf(null, phone).currentIndex, 3);
  assert.equal(newerOf(laptop, null).currentIndex, 1);
  assert.equal(newerOf(null, null), null);
});

test("a timed paper keeps the clock where the student stopped it", () => {
  const exam = normaliseSession({ ...leftMidway, style: "exam", secondsUsed: 1234 });
  const row = toSessionRow(USER, exam);
  assert.equal(row.seconds_used, 1234);
  assert.equal(fromSessionRow(row).secondsUsed, 1234);
  assert.equal(fromSessionRow(row).style, "exam");
});

test("savedAgo says when, in plain words", () => {
  const now = Date.parse("2026-12-17T09:00:00Z");
  assert.equal(savedAgo(now - 10_000, now), "just now");
  assert.equal(savedAgo(now - 60_000, now), "1 minute ago");
  assert.equal(savedAgo(now - 12 * 60_000, now), "12 minutes ago");
  assert.equal(savedAgo(now - 3 * 3_600_000, now), "3 hours ago");
  assert.equal(savedAgo(now - 26 * 3_600_000, now), "yesterday");
  assert.equal(savedAgo(now - 5 * 86_400_000, now), "5 days ago");
  assert.equal(savedAgo(0, now), "");
});
