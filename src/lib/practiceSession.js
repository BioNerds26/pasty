// The shape of a saved practice session, in one place, so the copy in this browser
// (src/lib/activeSession.js) and the copy on the server (the practice_sessions table) are read and
// written the same way.
//
//   { sessionTitle, questionIds, currentIndex, answers, drafts, mode, style, board, secondsUsed, updatedAt }
//
//   answers      question id -> "correct" | "partial" | "wrong"   (what the student has finished)
//   drafts       question id -> the saved answer state, so the question looks the same after resuming
//   secondsUsed  exam mode only: how long the paper had been running when the student left
//
// This file is pure: no network, no storage, no React. The store in practiceSessionStore.js does the
// reading and writing.

import { progressOf } from "./activeSession.js";

export const DEFAULT_TITLE = "Practice session";

export function normaliseSession(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!Array.isArray(raw.questionIds) || raw.questionIds.length === 0) return null;
  const title = typeof raw.sessionTitle === "string" ? raw.sessionTitle.trim() : "";
  return {
    sessionTitle: title || DEFAULT_TITLE,
    questionIds: raw.questionIds,
    currentIndex: Number.isInteger(raw.currentIndex) && raw.currentIndex >= 0 ? raw.currentIndex : 0,
    answers: raw.answers && typeof raw.answers === "object" ? raw.answers : {},
    drafts: raw.drafts && typeof raw.drafts === "object" ? raw.drafts : {},
    mode: typeof raw.mode === "string" && raw.mode ? raw.mode : "classified",
    style: raw.style === "exam" ? "exam" : "tutor",
    board: typeof raw.board === "string" ? raw.board : "",
    secondsUsed: Number.isFinite(raw.secondsUsed) && raw.secondsUsed >= 0 ? Math.round(raw.secondsUsed) : null,
    updatedAt: Number(raw.updatedAt) || 0,
  };
}

// A session worth offering to continue: it belongs to this exam board and it still has a question
// the student has not answered. A finished session is not resumable, even if it was never deleted.
export function isResumable(session, board) {
  if (!session) return false;
  if (board && session.board !== board) return false;
  return progressOf(session).answered < session.questionIds.length;
}

// The row the server keeps. Column names are snake_case; the app uses camelCase.
export function toSessionRow(userId, session) {
  const record = normaliseSession(session);
  if (!userId || !record) return null;
  return {
    user_id: userId,
    board: record.board,
    title: record.sessionTitle,
    mode: record.mode,
    style: record.style,
    question_ids: record.questionIds,
    current_index: record.currentIndex,
    answers: record.answers,
    drafts: record.drafts,
    seconds_used: record.secondsUsed,
    updated_at: new Date(record.updatedAt || Date.now()).toISOString(),
  };
}

export function fromSessionRow(row) {
  if (!row || typeof row !== "object") return null;
  const parsed = Date.parse(row.updated_at);
  return normaliseSession({
    sessionTitle: row.title,
    questionIds: row.question_ids,
    currentIndex: row.current_index,
    answers: row.answers,
    drafts: row.drafts,
    mode: row.mode,
    style: row.style,
    board: row.board,
    secondsUsed: row.seconds_used,
    updatedAt: Number.isFinite(parsed) ? parsed : 0,
  });
}

// When the same student has a copy here and a copy on the server, the newer one wins: they may have
// left the laptop and carried on from the phone, or the other way round.
export function newerOf(a, b) {
  if (!a) return b ?? null;
  if (!b) return a;
  return b.updatedAt > a.updatedAt ? b : a;
}

// A draft the student actually put something in. Opening a question and revealing its scheme also
// leaves a draft behind, and that is not an unfinished answer.
const META_KEYS = new Set(["revealed", "selfMarks", "answerId", "startedAt", "hints", "videoWatched"]);

export function draftHasContent(draft) {
  if (!draft || typeof draft !== "object") return false;
  return Object.entries(draft).some(([key, value]) => {
    if (META_KEYS.has(key)) return false;
    if (typeof value === "string") return value.trim() !== "";
    if (typeof value === "number") return true;
    if (Array.isArray(value)) return value.some((v) => v !== null && v !== "" && v !== undefined);
    if (value && typeof value === "object") return Object.keys(value).length > 0;
    return Boolean(value);
  });
}

// How many answers the student started but never submitted, so the resume card can say so.
export function unsubmittedCount(session) {
  if (!session) return 0;
  return Object.keys(session.drafts).filter((id) => !session.answers[id] && draftHasContent(session.drafts[id]))
    .length;
}

// "saved just now", "saved 12 minutes ago" - plain wording, no library.
export function savedAgo(updatedAt, now = Date.now()) {
  if (!updatedAt) return "";
  const seconds = Math.max(0, Math.round((now - updatedAt) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}
