import { supabase } from "./supabase";

const PAGE = 1000;
const MAX_ROWS = 5000;

const PRIOR = 0.7;
const PRIOR_WEIGHT = 2;

/* ---------------------------- fetching ---------------------------- */

export async function fetchAnswers(board) {
  const rows = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await supabase
      .from("user_answers")
      .select(
        "id, question_id, selected_option, is_correct, marks_awarded, attempted_at, question:questions(board, paper, topic_id, max_marks)"
      )
      .order("attempted_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  return rows.filter((a) => a.question?.board === board);
}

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

export function scoreOf(answer) {
  const max = answer.question?.max_marks;
  if (answer.marks_awarded != null && max > 0) {
    return Math.min(1, Number(answer.marks_awarded) / max);
  }
  return answer.is_correct ? 1 : 0;
}

export function marksOf(answer) {
  const max = Number(answer.question?.max_marks) > 0 ? Number(answer.question.max_marks) : 1;
  const got =
    answer.marks_awarded != null
      ? Math.min(max, Math.max(0, Number(answer.marks_awarded)))
      : answer.is_correct
        ? max
        : 0;
  return { got, max };
}

const round1 = (n) => Math.round(n * 10) / 10;

export function resultOf(answer) {
  if (answer.is_correct) return "correct";
  return Number(answer.marks_awarded) > 0 ? "partial" : "wrong";
}

export function isMissed(answer) {
  if (answer.is_correct === false) return true;
  const max = Number(answer.question?.max_marks);
  if (answer.marks_awarded != null && max > 0) return Number(answer.marks_awarded) < max;
  return !answer.is_correct;
}

export function latestMissedIds(rows) {
  const seen = new Set();
  const ids = [];
  for (const row of rows) {
    if (seen.has(row.question_id)) continue;
    seen.add(row.question_id);
    if (isMissed(row)) ids.push(row.question_id);
  }
  return ids;
}

/* ---------------------------- dates ---------------------------- */

const pad = (n) => String(n).padStart(2, "0");

export function dayKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Consecutive days with at least one answer, allowing 1 single-day freeze per 7-day window
// so a single busy exam day in another subject doesn't wipe out a student's momentum.
function computeStreak(keys, now) {
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  let frozen = false;

  if (!keys.has(dayKey(d))) {
    const yesterday = new Date(d);
    yesterday.setDate(yesterday.getDate() - 1);
    const twoDaysAgo = new Date(d);
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    if (keys.has(dayKey(yesterday))) {
      d.setDate(d.getDate() - 1);
    } else if (keys.has(dayKey(twoDaysAgo))) {
      // Yesterday was skipped: use the weekly streak freeze to bridge 1 missed day
      d.setDate(d.getDate() - 2);
      frozen = true;
    } else {
      return { streak: 0, streakFrozen: false };
    }
  }

  let n = 0;
  let daysSinceLastFreeze = frozen ? 0 : 7;
  while (true) {
    if (keys.has(dayKey(d))) {
      n += 1;
      daysSinceLastFreeze += 1;
      d.setDate(d.getDate() - 1);
    } else {
      // Allow bridging at most 1 missed day every 7 streak days
      const prev = new Date(d);
      prev.setDate(prev.getDate() - 1);
      if (daysSinceLastFreeze >= 7 && keys.has(dayKey(prev))) {
        frozen = true;
        daysSinceLastFreeze = 0;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
  }

  return { streak: n, streakFrozen: frozen };
}

/* ---------------------------- the big summary ---------------------------- */

export function computeStats(answers, topics, now = new Date()) {
  const topicById = new Map(topics.map((t) => [t.id, t]));
  const byTopic = new Map();
  const latestByQuestion = new Map();
  const perDay = {};
  const dayKeys = new Set();
  const weekAgo = now.getTime() - 7 * 86400000;
  let totalGot = 0;
  let totalMax = 0;
  let weekCount = 0;

  for (const a of answers) {
    const { got, max } = marksOf(a);
    totalGot += got;
    totalMax += max;

    const when = new Date(a.attempted_at);
    const key = dayKey(when);
    dayKeys.add(key);
    perDay[key] = (perDay[key] || 0) + 1;
    if (when.getTime() >= weekAgo) weekCount += 1;

    if (!latestByQuestion.has(a.question_id)) latestByQuestion.set(a.question_id, a);

    const topic = topicById.get(a.question?.topic_id);
    if (topic) {
      const entry = byTopic.get(topic.id) || { topic, attempts: 0, got: 0, max: 0, lastAt: a.attempted_at };
      entry.attempts += 1;
      entry.got += got;
      entry.max += max;
      byTopic.set(topic.id, entry);
    }
  }

  const chapters = [...byTopic.values()].map((e) => ({
    topic: e.topic,
    attempts: e.attempts,
    accuracy: Math.round((e.got / e.max) * 100),
    marks: round1(e.got),
    maxMarks: e.max,
    adjusted: ((e.got + PRIOR * PRIOR_WEIGHT) / (e.max + PRIOR_WEIGHT)) * 100,
    lastAt: e.lastAt,
  }));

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

  const todayKey = dayKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayCount = perDay[dayKey(yesterday)] || 0;
  const { streak, streakFrozen } = computeStreak(dayKeys, now);

  return {
    attempts: answers.length,
    unique: latestByQuestion.size,
    accuracy: totalMax ? Math.round((totalGot / totalMax) * 100) : null,
    marks: round1(totalGot),
    maxMarks: totalMax,
    weekCount,
    todayCount: perDay[todayKey] || 0,
    yesterdayCount,
    streak,
    streakFrozen,
    practisedToday: dayKeys.has(todayKey),
    missedCount: latestMissedIds(answers).length,
    week,
    byTopic: chapters,
  };
}

/* ---------------------------- display helpers ---------------------------- */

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
