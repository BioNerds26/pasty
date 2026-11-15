import { supabase } from "./supabase";

const PAGE = 1000; // Supabase returns at most 1000 rows per request
const MAX_ROWS = 5000;

// A chapter with very few answers shouldn't look "perfect" or "hopeless".
// We blend the real accuracy with an assumed 70% worth 2 questions of evidence.
const PRIOR = 0.7;
const PRIOR_WEIGHT = 2;

/* ---------------------------- fetching ---------------------------- */

// Every answer the student has given on THEIR board, newest first.
export async function fetchAnswers(board) {
  const rows = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await supabase
      .from("user_answers")
      .select(
        "id, question_id, is_correct, marks_awarded, attempted_at, question:questions(board, paper, topic_id, max_marks)"
      )
      .order("attempted_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  // Board filter on top of the database rule, so another board can never leak into the numbers
  return rows.filter((a) => a.question?.board === board);
}

// Only the chapters of the student's own syllabus
export async function fetchTopics(board) {
  const { data, error } = await supabase
    .from("topics")
    .select("id, board, code, chapter_number, title")
    .eq("board", board)
    .order("chapter_number");
  if (error) throw error;
  return data;
}

export async function fetchBookmarkCount(board) {
  const { data, error } = await supabase
    .from("bookmarks")
    .select("question_id, question:questions(board)")
    .limit(1000);
  if (error) throw error;
  return data.filter((b) => b.question?.board === board).length;
}

/* ---------------------------- scoring ---------------------------- */

// How well one answer went, from 0 to 1. Written answers count partial marks.
export function scoreOf(answer) {
  const max = answer.question?.max_marks;
  if (answer.marks_awarded != null && max > 0) {
    return Math.min(1, Number(answer.marks_awarded) / max);
  }
  return answer.is_correct ? 1 : 0;
}

// "correct" = full marks, "partial" = some marks, "wrong" = none
export function resultOf(answer) {
  if (answer.is_correct) return "correct";
  return Number(answer.marks_awarded) > 0 ? "partial" : "wrong";
}

// Questions whose most recent attempt was not full marks. Rows must be newest first.
export function latestMissedIds(rows) {
  const seen = new Set();
  const ids = [];
  for (const row of rows) {
    if (seen.has(row.question_id)) continue;
    seen.add(row.question_id);
    if (resultOf(row) !== "correct") ids.push(row.question_id);
  }
  return ids;
}

/* ---------------------------- dates ---------------------------- */

const pad = (n) => String(n).padStart(2, "0");

// "2026-11-14" in the student's own time zone
export function dayKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Consecutive days with at least one answer. A streak stays alive until the end of today.
function computeStreak(keys, now) {
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  if (!keys.has(dayKey(d))) {
    d.setDate(d.getDate() - 1);
    if (!keys.has(dayKey(d))) return 0;
  }
  let n = 0;
  while (keys.has(dayKey(d))) {
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/* ---------------------------- the big summary ---------------------------- */

export function computeStats(answers, topics, now = new Date()) {
  const topicById = new Map(topics.map((t) => [t.id, t]));
  const byTopic = new Map();
  const latestByQuestion = new Map();
  const perDay = {};
  const dayKeys = new Set();
  const weekAgo = now.getTime() - 7 * 86400000;
  let totalScore = 0;
  let weekCount = 0;

  for (const a of answers) {
    const score = scoreOf(a);
    totalScore += score;

    const when = new Date(a.attempted_at);
    const key = dayKey(when);
    dayKeys.add(key);
    perDay[key] = (perDay[key] || 0) + 1;
    if (when.getTime() >= weekAgo) weekCount += 1;

    if (!latestByQuestion.has(a.question_id)) latestByQuestion.set(a.question_id, a);

    const topic = topicById.get(a.question?.topic_id);
    if (topic) {
      const entry = byTopic.get(topic.id) || { topic, attempts: 0, score: 0, lastAt: a.attempted_at };
      entry.attempts += 1;
      entry.score += score;
      byTopic.set(topic.id, entry);
    }
  }

  const chapters = [...byTopic.values()].map((e) => ({
    topic: e.topic,
    attempts: e.attempts,
    accuracy: Math.round((e.score / e.attempts) * 100),
    adjusted: ((e.score + PRIOR * PRIOR_WEIGHT) / (e.attempts + PRIOR_WEIGHT)) * 100,
    lastAt: e.lastAt,
  }));

  // last 7 days, oldest first, for the activity chart
  const week = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    week.push({
      key: dayKey(d),
      label: d.toLocaleDateString(undefined, { weekday: "short" }),
      count: perDay[dayKey(d)] || 0,
    });
  }

  return {
    attempts: answers.length,
    unique: latestByQuestion.size,
    accuracy: answers.length ? Math.round((totalScore / answers.length) * 100) : null,
    weekCount,
    streak: computeStreak(dayKeys, now),
    practisedToday: dayKeys.has(dayKey(now)),
    missedCount: latestMissedIds(answers).length,
    week,
    byTopic: chapters,
  };
}

/* ---------------------------- display helpers ---------------------------- */

// Colour and label for an accuracy percentage
export function toneFor(accuracy) {
  if (accuracy >= 80)
    return { label: "Strong", bar: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400" };
  if (accuracy >= 65)
    return { label: "Good", bar: "bg-primary", text: "text-primary" };
  if (accuracy >= 50)
    return { label: "Needs work", bar: "bg-amber-500", text: "text-amber-600 dark:text-amber-400" };
  return { label: "Weak", bar: "bg-red-500", text: "text-red-600 dark:text-red-400" };
}

export const chapterLabel = (topic) => `${topic.chapter_number}. ${topic.title}`;
