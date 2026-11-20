// Study planner: turns the student's settings + results into a day-by-day schedule.
// Pure functions only (no React, no network), so they are easy to test.
//
// Settings shape (same as the study_plan_settings table):
//   school   [{ day, start, end }]            day: 0 = Sunday ... 6 = Saturday, times "HH:MM"
//   lessons  [{ day, start, end, label }]
//   exams    [{ date: "YYYY-MM-DD", label }]
//   current_unit, unit_started_on ("YYYY-MM-DD"), days_per_unit
//
// What the schedule does:
//  - moves the student to the next unit by itself (every days_per_unit days)
//  - finds free time around school and lessons
//  - gives every single day at least one short biology task (20 questions), even on the busiest day
//  - spends more time (and more revision) as an exam gets closer
//  - spends more of the revision time on the student's weakest finished units

const DAY_START = 7 * 60; // earliest study time
const DAY_END = 22 * 60; // latest study time
const LESSON_BUFFER = 20; // minutes to get home after a lesson
const MIN_WINDOW = 30; // ignore free gaps shorter than this
const GAP = 10; // break between two sessions
const MIN_SESSION = 15;
export const MIN_DAILY_MINUTES = 20; // the "20 questions" floor
const WEAK = 65; // accuracy below this = weak

/* ------------------------------ small helpers ------------------------------ */

const pad = (n) => String(n).padStart(2, "0");
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? ""));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
export function toMin(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm ?? ""));
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return v >= 0 && v <= 24 * 60 ? v : null;
}
export const fmtMin = (v) => `${pad(Math.floor(v / 60))}:${pad(v % 60)}`;
const round5 = (n) => Math.round(n / 5) * 5;
const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);

/* ------------------------------ where is the student in the syllabus ------------------------------ */

// Which unit is the student on at `date`? Moves forward by itself every days_per_unit days.
export function unitAt(settings, unitCount, date) {
  const start = parseISO(settings.unit_started_on) ?? startOfDay(date);
  const first = clamp((Number(settings.current_unit) || 1) - 1, 0, Math.max(unitCount - 1, 0));
  const per = clamp(Number(settings.days_per_unit) || 7, 1, 60);
  const elapsed = Math.max(0, daysBetween(start, date));
  const raw = first + Math.floor(elapsed / per);
  const finished = unitCount > 0 && raw >= unitCount;
  const index = Math.min(raw, Math.max(unitCount - 1, 0));
  const daysLeft = finished ? 0 : per - (elapsed % per);
  return { index, finished, daysLeft };
}

/* ------------------------------ free time ------------------------------ */

function busyBlocks(settings, weekday) {
  const out = [];
  for (const b of settings.school ?? []) {
    if (Number(b.day) !== weekday) continue;
    const s = toMin(b.start);
    const e = toMin(b.end);
    if (s != null && e != null && e > s) out.push([s, e]);
  }
  for (const b of settings.lessons ?? []) {
    if (Number(b.day) !== weekday) continue;
    const s = toMin(b.start);
    const e = toMin(b.end);
    if (s != null && e != null && e > s) out.push([s, Math.min(e + LESSON_BUFFER, 24 * 60)]);
  }
  return out;
}

// Free windows [[start, end], ...] (minutes since midnight) for one weekday
export function freeWindows(settings, weekday) {
  const busy = busyBlocks(settings, weekday).sort((a, b) => a[0] - b[0]);
  const free = [];
  let cursor = DAY_START;
  for (const [s, e] of busy) {
    if (s > cursor) free.push([cursor, Math.min(s, DAY_END)]);
    cursor = Math.max(cursor, e);
  }
  if (cursor < DAY_END) free.push([cursor, DAY_END]);
  return free.filter(([s, e]) => e - s >= MIN_WINDOW);
}

/* ------------------------------ exams ------------------------------ */

function nextExam(settings, today) {
  let best = null;
  for (const e of settings.exams ?? []) {
    const d = parseISO(e.date);
    if (!d) continue;
    const daysTo = daysBetween(today, d);
    if (daysTo < 0) continue;
    if (!best || daysTo < best.daysTo) best = { label: String(e.label ?? "").trim() || "Exam", date: e.date, daysTo };
  }
  return best;
}

function nextExamFor(settings, date) {
  return nextExam(settings, date);
}

function phaseFor(exam) {
  if (!exam || exam.daysTo > 28) return "learn";
  if (exam.daysTo > 7) return "revise";
  if (exam.daysTo >= 1) return "final";
  return "exam_day";
}

// More time as the exam gets closer
function examMultiplier(exam) {
  if (!exam || exam.daysTo > 42) return 1;
  if (exam.daysTo > 28) return 1.2;
  if (exam.daysTo > 14) return 1.5;
  if (exam.daysTo > 7) return 1.8;
  if (exam.daysTo >= 1) return 2;
  return 0.5;
}

/* ------------------------------ weak units ------------------------------ */

// accuracy (adjusted) per topic id, from the student's stats
function accuracyMap(stats) {
  const map = new Map();
  for (const c of stats?.byTopic ?? []) map.set(c.topic.id, { adjusted: c.adjusted, attempts: c.attempts });
  return map;
}

// Units already taught (or all of them near the exam), weakest first. Units with no results sit in the middle.
function weakestUnits(units, accuracy, upTo) {
  return units
    .slice(0, upTo)
    .map((u) => {
      const a = u.topicId ? accuracy.get(u.topicId) : null;
      return { unit: u, adjusted: a ? a.adjusted : 60, known: Boolean(a) };
    })
    .sort((x, y) => x.adjusted - y.adjusted || x.unit.n - y.unit.n);
}

/* ------------------------------ one day ------------------------------ */

const PAPERS = {
  cambridge_0610: ["paper_4", "paper_2"],
  edexcel_4bi1: ["paper_1b", "paper_2b"],
};

const practiceLink = (unit, paper) =>
  unit?.topicId
    ? `/practice/session?mode=classified&topic=${unit.topicId}${paper ? `&paper=${paper}` : ""}`
    : "/practice";

function sessionsFor({ phase, budget, learnUnit, finished, weak, dayNo, board }) {
  const papers = PAPERS[board] ?? PAPERS.cambridge_0610;
  const paper = papers[dayNo % papers.length];
  const pick = (k) => (weak.length ? weak[(dayNo + k) % Math.min(weak.length, 5)] : null);
  const hasWeak = weak.some((w) => w.adjusted < WEAK && w.known);

  const learn = (share) => ({
    kind: "learn",
    share,
    unit: learnUnit,
    title: `Learn: ${learnUnit?.label ?? "your next unit"}`,
    text: "Read your notes or watch the explanation video, then answer questions on it.",
    link: practiceLink(learnUnit),
    linkLabel: "Practise this unit",
  });
  const revise = (share, k) => {
    const w = pick(k);
    return {
      kind: "revise",
      share,
      unit: w?.unit ?? null,
      weak: Boolean(w && w.known && w.adjusted < WEAK),
      title: w ? `Revise: ${w.unit.label}` : "Revise your wrong answers",
      text:
        w && w.known && w.adjusted < WEAK
          ? `Weak area (${Math.round(w.adjusted)}%). Redo the questions you missed, then try new ones.`
          : "Redo the questions you missed, then try new ones.",
      link: w ? practiceLink(w.unit) : "/practice/session?mode=wrong",
      linkLabel: w ? "Practise this unit" : "Practise wrong answers",
    };
  };
  const paperSet = (share) => {
    const w = pick(2) ?? pick(0);
    return {
      kind: "paper",
      share,
      unit: w?.unit ?? null,
      title: "Timed questions",
      text: "Set a timer and answer exam-style questions, about one minute per mark. Check every mark scheme.",
      link: w ? practiceLink(w.unit, paper) : "/practice",
      linkLabel: "Start timed practice",
    };
  };
  const quick = () => {
    const u = phase === "learn" || phase === "revise" ? learnUnit : pick(0)?.unit ?? learnUnit;
    return {
      kind: "quick",
      share: 1,
      unit: u,
      title: "Daily 20 questions",
      text: "Your minimum for today: 20 biology questions. Even a short day keeps the habit.",
      link: practiceLink(u),
      linkLabel: "Do 20 questions",
    };
  };

  // Tiny budget: only the daily minimum
  if (budget < MIN_SESSION * 2) return [quick()];

  if (phase === "exam_day") return [quick()];
  if (phase === "final") return [revise(0.5, 0), paperSet(0.5)];
  if (phase === "revise") {
    return finished
      ? [revise(0.55, 0), paperSet(0.45)]
      : [revise(hasWeak ? 0.5 : 0.4, 0), learn(0.35), paperSet(hasWeak ? 0.15 : 0.25)];
  }
  // learn phase (or no exam yet)
  if (finished) return [revise(0.6, 0), paperSet(0.4)];
  if (weak.length === 0) return [learn(1)];
  return hasWeak ? [learn(0.5), revise(0.5, 0)] : [learn(0.6), revise(0.4, 0)];
}

// Put the sessions into the free windows (in order). A session that does not fit shrinks, and one with no
// room at all is shown without a time ("do it before bed").
function placeSessions(sessions, windows) {
  const slots = windows.map(([s, e]) => ({ at: s, end: e }));
  return sessions.map((s) => {
    for (const w of slots) {
      const room = w.end - w.at;
      if (room >= MIN_SESSION) {
        const len = Math.min(s.minutes, room);
        const start = w.at;
        w.at += len + GAP;
        return { ...s, minutes: len, start: fmtMin(start), end: fmtMin(start + len) };
      }
    }
    return { ...s, start: null, end: null };
  });
}

/* ------------------------------ the schedule ------------------------------ */

// stats: from computeStats (uses stats.byTopic); units: from buildUnits
// Returns { days: [...], nextExam, now: { unit, finished, daysLeft, nextUnit } }
export function buildSchedule(settings, units, stats, board, today = new Date(), horizon = 7) {
  const base = startOfDay(today);
  const accuracy = accuracyMap(stats);
  const count = units.length;
  const days = [];

  for (let i = 0; i < horizon; i++) {
    const date = new Date(base);
    date.setDate(base.getDate() + i);
    const weekday = date.getDay();

    const exam = nextExamFor(settings, date);
    const phase = phaseFor(exam);
    const cur = unitAt(settings, count, date);
    const free = freeWindows(settings, weekday);
    const freeMin = free.reduce((sum, [s, e]) => sum + (e - s), 0);

    // minutes for the day: more on a free day, more near an exam, never more than 70% of the free time
    const baseMin = freeMin >= 300 ? 90 : 50;
    let budget = round5(Math.min(baseMin * examMultiplier(exam), freeMin * 0.7, 240));
    budget = Math.max(budget, MIN_DAILY_MINUTES);

    // revision pool: units already taught; near the exam, the whole syllabus
    const upTo = phase === "final" || phase === "exam_day" || cur.finished ? count : cur.index;
    const weak = weakestUnits(units, accuracy, upTo);

    const learnUnit = cur.finished ? null : units[cur.index] ?? null;
    const plan = sessionsFor({
      phase,
      budget,
      learnUnit,
      finished: cur.finished,
      weak,
      dayNo: i,
      board,
    });

    // split the budget by the shares, in steps of 5 minutes, no session under 15
    const total = plan.reduce((s, p) => s + p.share, 0) || 1;
    let sessions = plan.map((p) => ({ ...p, minutes: Math.max(MIN_SESSION, round5((budget * p.share) / total)) }));
    if (budget < MIN_SESSION * 2) sessions = sessions.map((p) => ({ ...p, minutes: Math.max(budget, MIN_DAILY_MINUTES) }));

    days.push({
      index: i + 1,
      date,
      iso: toISO(date),
      phase,
      examInDays: exam ? exam.daysTo : null,
      unit: learnUnit,
      freeMinutes: freeMin,
      minutes: sessions.reduce((s, p) => s + p.minutes, 0),
      sessions: placeSessions(sessions, free),
    });
  }

  const now = unitAt(settings, count, base);
  return {
    days,
    nextExam: nextExam(settings, base),
    now: {
      unit: now.finished ? null : units[now.index] ?? null,
      finished: now.finished,
      daysLeft: now.daysLeft,
      nextUnit: now.finished ? null : units[now.index + 1] ?? null,
    },
  };
}

/* ------------------------------ checking what the student typed ------------------------------ */

// Returns a text for the first problem, or "" when everything is fine
export function validateSettings(s) {
  for (const b of s.school ?? []) {
    const a = toMin(b.start);
    const e = toMin(b.end);
    if (a == null || e == null || e <= a) return "School hours: the end time must be after the start time.";
  }
  for (const b of s.lessons ?? []) {
    const a = toMin(b.start);
    const e = toMin(b.end);
    if (a == null || e == null || e <= a) return "Lessons: the end time must be after the start time.";
  }
  for (const e of s.exams ?? []) {
    if (!parseISO(e.date)) return "Exams: every exam needs a date.";
  }
  const per = Number(s.days_per_unit);
  if (!Number.isInteger(per) || per < 1 || per > 60) return "Days per unit must be a whole number from 1 to 60.";
  if (!parseISO(s.unit_started_on)) return "Pick the date you started your current unit.";
  return "";
}