// src/lib/nextStudy.js
//
// The one place that answers "what should this student study next".
//
// Two different questions get asked of the app, and each has exactly one answer here.
//
// 1. "Which chapter is my weakest / what should I focus on?"
//    rankChapters() (planner.js) orders chapters by `adjusted`, the smoothed accuracy the plan
//    has always used, so one wrong answer cannot outrank a week of them. This module adds the
//    evidence bar: a chapter needs MIN_CHAPTER_EVIDENCE answers before it may be called weakest,
//    and thinly answered chapters are listed after the ones we can judge.
//    rankedChapters(), weakestChapter() and studyFocus() are the only ways in, and the dashboard's
//    chapter card, the Plan page's focus list and plan, the parent's plan and the mascot's line
//    all read them, so none of them can name a different chapter.
//
// 2. "What is today's task?"
//    todayPlan() returns the day to do now: the first day of the personal 7-day schedule when the
//    student has set one up (study_plan_settings), otherwise the first day of the adaptive plan.
//    The dashboard's today card and the Plan page's hero render the same object.
//
// Nothing here computes a number of its own: it picks between rules that already existed, so no
// accuracy, mark or streak figure changes meaning.

import { MIN_ATTEMPTS, buildPlan, rankChapters } from "./planner.js";
import { buildSchedule } from "./studyPlanner.js";
import { buildUnits } from "./syllabus.js";

// Answers on a chapter before it may be called the weakest one. Five is the same evidence bar the
// adaptive plan uses before it plans anything at all (MIN_ATTEMPTS).
export const MIN_CHAPTER_EVIDENCE = MIN_ATTEMPTS;

// Weakest first, and a chapter with too few answers behind it after the ones we can judge.
// Every surface that puts chapters in order uses this comparator.
export function byWeakness(a, b, minEvidence = MIN_CHAPTER_EVIDENCE) {
  const aThin = a.attempts >= minEvidence ? 0 : 1;
  const bThin = b.attempts >= minEvidence ? 0 : 1;
  return aThin - bThin || a.adjusted - b.adjusted || b.attempts - a.attempts;
}

// Every chapter the student has answered, weakest first (evidence first, thin chapters after).
// Entries are rankChapters()' shape: { topic, attempts, accuracy, adjusted, lastAt }.
export function rankedChapters(stats, topics, board) {
  if (!stats || !topics) return [];
  const { attempted } = rankChapters(stats, topics, board);
  return [...attempted].sort(byWeakness);
}

// The weakest chapter, or null when nothing has enough answers behind it yet.
export function weakestChapter(stats, topics, board, minEvidence = MIN_CHAPTER_EVIDENCE) {
  return rankedChapters(stats, topics, board).find((c) => c.attempts >= minEvidence) ?? null;
}

// The chapters a plan is built from: weak ones first, then chapters not started, then strong ones
// to fill up. This is the order the plan, the focus list and the today card all use.
export function studyFocus(stats, topics, board, size = 4) {
  const ranked = rankedChapters(stats, topics, board);
  const { untouched } = rankChapters(stats, topics, board);
  const weak = ranked.filter((c) => c.adjusted < 80);
  const strong = ranked.filter((c) => c.adjusted >= 80);
  return [...weak, ...untouched, ...strong].slice(0, size);
}

// Today's task: a day object shaped for TodayTasksCard, tagged with where it came from.
//   source "schedule": the student's own study plan says what today is
//   source "adaptive": no plan set up, so day 1 of the weak-chapter plan
// Returns null when there is nothing honest to show yet.
export function todayPlan({ stats, topics, board, scope = null, settings = null, now = new Date() }) {
  if (!stats || !topics || !board) return null;

  if (settings) {
    const units = buildUnits(board, topics);
    if (units.length) {
      const schedule = buildSchedule(settings, units, stats, board, now, 1, scope);
      const day = schedule?.days?.[0] ?? null;
      if (day) return { ...day, source: "schedule" };
    }
  }

  if (stats.attempts < MIN_ATTEMPTS) return null;
  const day = buildPlan(studyFocus(stats, topics, board), board, now, scope)[0] ?? null;
  return day ? { ...day, source: "adaptive" } : null;
}
