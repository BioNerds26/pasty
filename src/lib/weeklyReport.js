import { configFor, paperShort, studentPapersFor } from "./practice";
import { supabase } from "./supabase";
import { MIN_CHAPTER_EVIDENCE } from "./nextStudy";

// Manual weekly parent reports (admin). The numbers come from the admin_weekly_stats() SQL function
// (last 7 days, Cairo time), the "sent" marks from the weekly_reports_log table.

/* ------------------------------ loading ------------------------------ */

// -> { from, to, weekStart, byStudent: Map(studentId -> stats) }
export async function fetchWeeklyStats() {
  const { data, error } = await supabase.rpc("admin_weekly_stats");
  if (error) throw error;
  return {
    from: data.from,
    to: data.to,
    weekStart: data.week_start,
    byStudent: new Map((data.students ?? []).map((s) => [s.id, s])),
  };
}

// Students already marked as sent for this week: Map(studentId -> row)
export async function fetchSent(weekStart) {
  const { data, error } = await supabase
    .from("weekly_reports_log")
    .select("student_id, sent_at, status")
    .eq("week_start_date", weekStart)
    .eq("status", "sent");
  if (error) throw error;
  return new Map(data.map((r) => [r.student_id, r]));
}

export async function markSent(studentId, weekStart, report) {
  const { error } = await supabase.from("weekly_reports_log").upsert(
    {
      student_id: studentId,
      week_start_date: weekStart,
      questions_solved: report.solved,
      accuracy_percent: report.accuracy ?? 0,
      status: "sent",
      sent_at: new Date().toISOString(),
      error_message: null,
    },
    { onConflict: "student_id,week_start_date" }
  );
  if (error) throw error;
}

export async function unmarkSent(studentId, weekStart) {
  const { error } = await supabase
    .from("weekly_reports_log")
    .delete()
    .eq("student_id", studentId)
    .eq("week_start_date", weekStart);
  if (error) throw error;
}

/* ------------------------------ building the report ------------------------------ */

const PRIOR = 0.7; // chapter ranking only: a chapter with very little evidence should not look perfect or hopeless
const PRIOR_WEIGHT = 2;
const num = (v) => Number(v) || 0;
const pct = (got, max) => (max > 0 ? Math.round((got / max) * 100) : null);

export const chapterName = (t) => `Chapter ${t.chapter_number}: ${t.title}`;

// "A* Track" 80%+, "A Track" 70-79%, otherwise "Needs Focus"
export function trackOf(accuracy) {
  if (accuracy == null) return null;
  if (accuracy >= 80) return { key: "astar", label: "A* Track" };
  if (accuracy >= 70) return { key: "a", label: "A Track" };
  return { key: "focus", label: "Needs Focus" };
}

// stat: one entry of byStudent (or undefined = no activity). topicById: Map(id -> topic).
export function buildWeeklyReport(student, stat, topicById) {
  const solved = num(stat?.solved);
  const marks = num(stat?.marks);
  const maxMarks = num(stat?.max_marks);
  const accuracy = pct(marks, maxMarks);

  // One row for every paper of the student's board (papers with no questions show as empty)
  const byPaper = new Map((stat?.papers ?? []).map((p) => [p.paper, p]));
  const papers = studentPapersFor(student.board).map((p) => {
    const row = byPaper.get(p.value);
    return {
      value: p.value,
      label: p.short,
      solved: num(row?.solved),
      accuracy: row ? pct(num(row.marks), num(row.max)) : null,
    };
  });

  // Strongest and weakest chapter of the week
  // The chapter to work on is chosen from this week, but whether a chapter has enough behind it to be
  // called weak is judged on the student's all-time count for it: a parent paying for this wants a
  // signal, and a student who spread 20 questions over eight chapters this week still has a history.
  // Payloads from before admin_weekly_stats returned all_time fall back to this week's count.
  const ranked = (stat?.topics ?? [])
    .map((t) => ({
      topic: topicById.get(t.topic_id),
      solved: num(t.solved),
      allTime: t.all_time == null ? null : num(t.all_time),
      got: num(t.marks),
      max: num(t.max),
    }))
    .filter((t) => t.topic && t.max > 0)
    .map((t) => ({
      ...t,
      accuracy: pct(t.got, t.max),
      score: (t.got + PRIOR * PRIOR_WEIGHT) / (t.max + PRIOR_WEIGHT),
    }))
    .sort((a, b) => b.score - a.score || b.max - a.max || a.topic.chapter_number - b.topic.chapter_number);

  const strongest = ranked[0] ?? null;
  // Same five-answer bar as the student's own screens, judged on all-time counts: the weakest of the
  // chapters that have a history, not whichever chapter happened to be touched twice this week.
  const evidenceFor = (t) => (t.allTime == null ? t.solved : t.allTime);
  const judged = ranked.filter((t) => evidenceFor(t) >= MIN_CHAPTER_EVIDENCE); // ranked is best first
  const enoughEvidence = judged.length > 0;
  const weakest = [...judged].reverse().find((t) => t.accuracy < 80) ?? null; // nothing to revise when every judged chapter is 80%+

  return {
    solved,
    accuracy,
    activeDays: num(stat?.active_days),
    // Optional: only set when the weekly stats ever include them (the current SQL function does not)
    streak: stat?.streak == null ? null : num(stat.streak),
    total: stat?.total_solved == null ? null : num(stat.total_solved),
    track: trackOf(accuracy),
    papers,
    strongest,
    weakest,
    enoughEvidence,
  };
}

/* ------------------------------ dates and numbers ------------------------------ */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-11-10" -> "10 Nov 2026"
export function prettyDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// "10 Nov – 16 Nov 2026"
export function rangeLabel(from, to) {
  const [fy] = from.split("-").map(Number);
  const [ty] = to.split("-").map(Number);
  const a = prettyDate(from);
  return `${fy === ty ? a.replace(` ${fy}`, "") : a} – ${prettyDate(to)}`;
}

// Turns a parent's number into WhatsApp format: digits only, country code first.
//   01012345678 -> 201012345678      +201012345678 -> 201012345678      0020 101 234 5678 -> 2010...
// Numbers from other countries (written with + or 00) are kept as they are. Returns null if too short.
export function normalizeWhatsApp(raw) {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("00")) d = d.slice(2);
  if (/^01\d{9}$/.test(d)) d = `20${d.slice(1)}`; // Egyptian mobile written locally
  else if (/^1\d{9}$/.test(d)) d = `20${d}`; // Egyptian mobile without the 0
  return d.length >= 8 && d.length <= 15 ? d : null;
}

export const reportFileName = (name) => {
  const safe = String(name || "Student")
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "_")
    .replace(/^_+|_+$/g, "");
  return `${safe || "Student"}_Pasty_Weekly_Report.pdf`;
};

/* ------------------------------ the WhatsApp text ------------------------------ */

const firstName = (name) => String(name || "").trim().split(/\s+/)[0];

// Advice, not a figure from the admin screen: a restart suggestion for a week with no answers.
// admin_weekly_stats() does not return it, so do not treat it as data anywhere else.
const RESTART_QUESTIONS = 10;

// The parent message. Four shapes, and each one is picked from what buildWeeklyReport() has already
// worked out, so nothing is recomputed here:
//   solved === 0                               nothing happened this week
//   a chapter to work on                       the normal week
//   no chapter, not enough answers behind one  activity, spread too thin to name a chapter
//   no chapter, every judged chapter at 80%+   nothing to point at this week
// Facts only: the counts the screen shows and which chapter to look at next. No word about effort,
// ability or potential, because the numbers cannot support one and a parent reads it as a verdict.
// No pronouns either: the profile has no gender, so the sentences carry the student's first name.
const TEXT = {
  en: {
    child: "your child",
    hello: (who) => `Hello, this is Pasty's weekly note about ${who}.`,
    week: (range) => `This week (${range})`,
    days: (n) => `practised on ${n} of the 7 days`,
    questions: (n) => `answered ${n} ${n === 1 ? "question" : "questions"}`,
    marks: (pct) => `earned ${pct}% of the marks on them`,
    best: (chapter) => `Best chapter this week: ${chapter}.`,
    nextStep: (chapter) => `Next step: review ${chapter} and answer a few questions on it on the site.`,
    spread:
      "The questions were spread across several chapters, so there is no single chapter to point at yet. One chapter next week will make it clear.",
    clear: (who) =>
      `No chapter with enough answers is below 80% this week, so there is nothing to fix. Next step: a chapter ${who} has not practised yet.`,
    nothing: "No questions were answered on the site this week.",
    restart: `The simplest way back: one chapter, ${RESTART_QUESTIONS} questions, and the habit returns.`,
    pdf: "The detailed report is in the PDF with this message.",
    stop: 'To stop these messages, reply "stop".',
  },
  ar: {
    child: "ابنك",
    hello: (who) => `السلام عليكم، ده تقرير الأسبوع من Pasty عن ${who}.`,
    week: (range) => `الأسبوع ده (${range})`,
    days: (n) => `ذاكر ${n} من ٧ أيام`,
    questions: (n) =>
      n === 1 ? "وحل سؤال واحد" : n === 2 ? "وحل سؤالين" : n <= 10 ? `وحل ${n} أسئلة` : `وحل ${n} سؤال`,
    marks: (pct) => `وجاب ${pct}٪ من درجاتهم`,
    best: (chapter) => `أحسن فصل الأسبوع: ${chapter}.`,
    nextStep: (chapter) => `الخطوة الجاية: يراجع ${chapter} ويحل عليه أسئلة من الموقع.`,
    spread:
      "الأسئلة اتوزعت على فصول كتير، فمفيش فصل واحد أقدر أقوله محتاج شغل. لو ركّز على فصل واحد الأسبوع الجاي، الصورة هتوضح.",
    clear: () =>
      "مفيش فصل عنده إجابات كافية ونسبته أقل من ٨٠٪ الأسبوع ده، فمفيش حاجة محددة تتصلح. الخطوة الجاية: فصل جديد.",
    nothing: "الأسبوع ده مفيش أسئلة اتحلت على الموقع.",
    restart: `أول خطوة بسيطة: فصل واحد، ${RESTART_QUESTIONS} أسئلة، ويرجع تاني.`,
    pdf: "التقرير التفصيلي في الـ PDF اللي مع الرسالة.",
    stop: 'لو عايز توقف الرسايل دي، رد بكلمة "إلغاء".',
  },
};

// "a, b and c" in English, "أ، ب، ج" in Arabic.
const joinList = (list, lang) => {
  if (list.length <= 1) return list[0] ?? "";
  if (lang === "ar") return list.join("، ");
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
};

// The text that opens in WhatsApp. lang defaults to English, which is what the admin screen sends
// today; pass "ar" for the Arabic wording, which is the same message.
export function buildWhatsAppText(student, report, range, lang = "en") {
  const T = TEXT[lang] ?? TEXT.en;
  const who = firstName(student?.full_name) || T.child;
  const solved = Number(report?.solved) || 0;
  const lines = [T.hello(who), ""];

  if (solved === 0) {
    lines.push(T.nothing, T.restart);
  } else {
    const facts = [T.days(Number(report.activeDays) || 0), T.questions(solved)];
    if (report.accuracy != null) facts.push(T.marks(report.accuracy));
    lines.push(`${T.week(range)}: ${joinList(facts, lang)}.`);
    if (report.weakest) {
      if (report.strongest) lines.push(T.best(chapterName(report.strongest.topic)));
      lines.push(T.nextStep(chapterName(report.weakest.topic)));
    } else {
      lines.push(report.enoughEvidence === false ? T.spread : T.clear(who));
    }
  }

  lines.push("", T.pdf, T.stop);
  return lines.join("\n");
}

export const whatsAppLink = (digits, text) => `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;

export { paperShort };
