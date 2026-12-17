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

const firstName = (name) => String(name || "your child").trim().split(/\s+/)[0];

// Leads with positive effort (streak, questions solved), then the score, then the weekly parenting tip.
export function buildWhatsAppText(student, report, range) {
  const name = student.full_name || "your child";
  const who = firstName(name);
  const tipLine = "💡 The PDF also has this week's tip for parents: how to support " + who + " (in Arabic).";
  if (report.solved === 0) {
    return [
      "Hello, this is Pasty 👋",
      "",
      `A friendly note about ${name} (${range}):`,
      `${who} has not practised on Pasty this week. A quick 15-minute review session on one chapter is a great way to restart and keep the momentum going.`,
      "",
      tipLine,
      "The weekly report is attached. Thank you!",
    ].join("\n");
  }
  const streak = report.streak ?? null;
  const lines = [
    "Hello, this is Pasty 👋",
    "",
    `Here is ${name}'s weekly Biology progress (${range}). ${who} is putting in real effort 💪`,
    streak != null && streak > 0
      ? `🔥 Day streak: ${streak}`
      : `🔥 Practised on ${report.activeDays} of the last 7 days`,
    `✅ Questions solved: ${report.solved} this week${report.total != null && report.total > report.solved ? ` (${report.total} in total)` : ""}`,
  ];
  // Every figure below says which period it comes from. The chapter to work on is picked using the
  // student's history, so its score is given as this week's and its history as a count of answers:
  // a parent must never read a two-month figure as this week's score.
  if (report.accuracy != null) lines.push(`🎯 Overall score this week: ${report.accuracy}%`);
  if (report.strongest) lines.push(`🌱 Strongest chapter this week: ${chapterName(report.strongest.topic)}`);
  if (!report.weakest) {
    // Say it rather than drop the line: a parent who had one last week should not just see it vanish.
    lines.push(
      report.enoughEvidence === false
        ? "📌 Chapter to work on: not enough answers on any one chapter yet to say. A few more questions on the same chapter will make it clear."
        : "📌 Chapter to work on: nothing urgent this week."
    );
  }
  if (report.weakest) {
    const w = report.weakest;
    const history = w.allTime != null ? ` He has answered ${w.allTime} questions on this chapter in total.` : "";
    lines.push(
      `📌 Chapter to work on this week: ${chapterName(w.topic)}. This week: ${w.accuracy}% from ${w.solved} ${w.solved === 1 ? "question" : "questions"}.${history} Step-by-step video explanations are on Pasty.`
    );
  }
  lines.push("", tipLine, "The full report is attached as a PDF. Thank you!");
  return lines.join("\n");
}

export const whatsAppLink = (digits, text) => `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;

export { paperShort };
