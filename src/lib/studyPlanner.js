// Study planner: turns the student's settings + results into a day-by-day schedule.
// Pure functions only (no React, no network), so they are easy to test.

const DAY_START = 7 * 60;
const DAY_END = 22 * 60;
const LESSON_BUFFER = 20;
const MIN_WINDOW = 30;
const GAP = 10;
const MIN_SESSION = 15;
export const MIN_DAILY_MINUTES = 10; // 10-min minimum mode (5 questions)
const WEAK = 65;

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

/* ------------------------------ syllabus progress ------------------------------ */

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

/* ------------------------------ exams & weekly quiz ------------------------------ */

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

// Returns true if `weekday` is 1 or 2 days before the configured weekly quiz day
function isWeeklyQuizPrepDay(weeklyQuiz, weekday) {
  if (!weeklyQuiz?.enabled || weeklyQuiz.day == null) return false;
  const quizDay = Number(weeklyQuiz.day);
  const diff = (quizDay - weekday + 7) % 7;
  return diff === 1 || diff === 2;
}

function phaseFor(exam) {
  if (!exam || exam.daysTo > 28) return "learn";
  if (exam.daysTo > 7) return "revise";
  if (exam.daysTo >= 1) return "final";
  return "exam_day";
}

function examMultiplier(exam) {
  if (!exam || exam.daysTo > 42) return 1;
  if (exam.daysTo > 28) return 1.2;
  if (exam.daysTo > 14) return 1.5;
  if (exam.daysTo > 7) return 1.8;
  if (exam.daysTo >= 1) return 2;
  return 0.5;
}

/* ------------------------------ weak units ------------------------------ */

function accuracyMap(stats) {
  const map = new Map();
  for (const c of stats?.byTopic ?? []) map.set(c.topic.id, { adjusted: c.adjusted, attempts: c.attempts });
  return map;
}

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
// Year 9 Cambridge (Core mode): the same rotation, on the Core papers
const CORE_PAPERS_ROTATION = ["paper_3", "paper_1"];

const practiceLink = (unit, paper) =>
  unit?.topicId
    ? `/practice/session?mode=classified&topic=${unit.topicId}${paper ? `&paper=${paper}` : ""}`
    : "/practice";

function sessionsFor({ phase, budget, learnUnit, finished, weak, dayNo, board, quizUnit, scope }) {
  const coreOnly = Boolean(scope) && board === "cambridge_0610";
  const papers = coreOnly ? CORE_PAPERS_ROTATION : PAPERS[board] ?? PAPERS.cambridge_0610;
  const paper = papers[dayNo % papers.length];
  const pick = (k) => (weak.length ? weak[(dayNo + k) % Math.min(weak.length, 5)] : null);
  const hasWeak = weak.some((w) => w.adjusted < WEAK && w.known);

  const quizPrep = (share) => ({
    kind: "quiz_prep",
    share,
    unit: quizUnit,
    title: `Weekly Quiz Prep: ${quizUnit.label}`,
    text: "Targeted practice before your weekly Biology quiz so you walk in confident.",
    link: practiceLink(quizUnit),
    linkLabel: "Start quiz prep",
  });

  const learn = (share) => ({
    kind: "learn",
    share,
    unit: learnUnit,
    title: `Learn: ${learnUnit?.label ?? "your next unit"}`,
    text: "Review your notes or watch the explanation video, then practise questions on it.",
    link: practiceLink(learnUnit),
    linkLabel: "Start practicing",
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
          ? `Weak area (${Math.round(w.adjusted)}%). Redo missed questions, then solve fresh ones.`
          : "Redo missed questions, then solve fresh ones.",
      link: w ? practiceLink(w.unit) : "/practice/session?mode=wrong",
      linkLabel: w ? "Practise this chapter" : "Practise wrong answers",
    };
  };

  const paperSet = (share) => {
    const w = pick(2) ?? pick(0);
    return {
      kind: "paper",
      share,
      unit: w?.unit ?? null,
      title: "Exam-style timed questions",
      text: "Practise exam questions (~1 min per mark) and check the mark scheme keywords.",
      link: w ? practiceLink(w.unit, paper) : "/practice",
      linkLabel: "Start timed practice",
    };
  };

  const quick = () => {
    const u = quizUnit ?? (phase === "learn" || phase === "revise" ? learnUnit : pick(0)?.unit ?? learnUnit);
    return {
      kind: "quick",
      share: 1,
      unit: u,
      title: "Quick 10-min session (5 questions)",
      text: "Busy day minimum: 5 Biology questions to keep your streak alive without stress.",
      link: practiceLink(u),
      linkLabel: "Start 5 questions",
    };
  };

  if (budget < MIN_SESSION * 2) return [quick()];

  if (phase === "exam_day") return [quick()];
  if (phase === "final") return [revise(0.5, 0), paperSet(0.5)];

  if (quizUnit) {
    return finished
      ? [quizPrep(0.6), revise(0.4, 0)]
      : [quizPrep(0.6), learn(0.4)];
  }

  if (phase === "revise") {
    return finished
      ? [revise(0.55, 0), paperSet(0.45)]
      : [revise(hasWeak ? 0.5 : 0.4, 0), learn(0.35), paperSet(hasWeak ? 0.15 : 0.25)];
  }

  if (finished) return [revise(0.6, 0), paperSet(0.4)];
  if (weak.length === 0) return [learn(1)];
  return hasWeak ? [learn(0.5), revise(0.5, 0)] : [learn(0.6), revise(0.4, 0)];
}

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

// scope: the Core paper list for Year 9 Cambridge students (see useYear9Scope), or null.
export function buildSchedule(settings, units, stats, board, today = new Date(), horizon = 7, scope = null) {
  const base = startOfDay(today);
  const accuracy = accuracyMap(stats);
  const count = units.length;
  const days = [];
  const weeklyQuiz = settings.weekly_quiz;
  const quizUnitObj =
    weeklyQuiz?.enabled && weeklyQuiz.topic_id
      ? units.find((u) => Number(u.topicId) === Number(weeklyQuiz.topic_id)) ?? null
      : null;

  for (let i = 0; i < horizon; i++) {
    const date = new Date(base);
    date.setDate(base.getDate() + i);
    const weekday = date.getDay();

    const exam = nextExam(settings, date);
    const phase = phaseFor(exam);
    const cur = unitAt(settings, count, date);
    const free = freeWindows(settings, weekday);
    const freeMin = free.reduce((sum, [s, e]) => sum + (e - s), 0);

    const baseMin = freeMin >= 300 ? 60 : 40;
    let budget = round5(Math.min(baseMin * examMultiplier(exam), freeMin * 0.7, 180));
    budget = Math.max(budget, 20);

    const upTo = phase === "final" || phase === "exam_day" || cur.finished ? count : cur.index;
    const weak = weakestUnits(units, accuracy, upTo);
    const learnUnit = cur.finished ? null : units[cur.index] ?? null;
    const quizPrepToday = isWeeklyQuizPrepDay(weeklyQuiz, weekday) ? quizUnitObj : null;

    const plan = sessionsFor({
      phase,
      budget,
      learnUnit,
      finished: cur.finished,
      weak,
      dayNo: i,
      board,
      quizUnit: quizPrepToday,
      scope,
    });

    const total = plan.reduce((s, p) => s + p.share, 0) || 1;
    let sessions = plan.map((p) => ({ ...p, minutes: Math.max(MIN_SESSION, round5((budget * p.share) / total)) }));
    if (budget < MIN_SESSION * 2) sessions = sessions.map((p) => ({ ...p, minutes: Math.max(budget, MIN_DAILY_MINUTES) }));

    const totalMinutes = sessions.reduce((s, p) => s + p.minutes, 0);
    // ~1 question per 2 minutes, clamped between 8 and 30 questions
    const targetQuestions = clamp(Math.round(totalMinutes / 2), 8, 30);

    days.push({
      index: i + 1,
      date,
      iso: toISO(date),
      phase,
      isQuizPrep: Boolean(quizPrepToday),
      examInDays: exam ? exam.daysTo : null,
      // The chapter this day is actually about: the one its first session opens. It used to be
      // `learnUnit` whatever the phase was, so in the final week the card was titled with a
      // chapter none of that day's sessions touched while its button opened a different one.
      unit: quizPrepToday ?? sessions[0]?.unit ?? learnUnit,
      freeMinutes: freeMin,
      minutes: totalMinutes,
      targetQuestions,
      primaryLink: sessions[0]?.link ?? "/practice",
      primaryLabel: sessions[0]?.linkLabel ?? "Start practicing",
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

/* ------------------------------ validation ------------------------------ */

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
