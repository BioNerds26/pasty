import { computeStats, fetchAnswers, fetchTopics } from "./analytics";
import { normalizeWhatsApp } from "./weeklyReport";
import { MIN_ATTEMPTS, buildPlan, pickFocus, rankChapters } from "./planner";
import { waDigits } from "./plan";
import { paperShort } from "./practice";
import { supabase } from "./supabase";

// The parent invitation funnel: the student's results are turned into a small, fixed "snapshot" that is saved with a
// secret link (create_parent_share). The parent opens /p/<token> without logging in and sees that snapshot.
// A snapshot is plain JSON made of strings and numbers only: never HTML, never phone numbers, username or school.

export const SNAPSHOT_VERSION = 1;
export const MAX_TOPICS = 25;
const MAX_WORDS = 3; // strengths and weaknesses shown
const MIN_FOR_RANKING = 2; // a chapter needs this many answers before it is called a strength or a weakness
const MAX_TEXT = 80; // longest text kept for one title

const clip = (value, max = MAX_TEXT) => String(value ?? "").trim().slice(0, max);

/* ------------------------------ the snapshot ------------------------------ */

// What each kind of study day means, in Arabic. {paper} is replaced with "Paper 2" etc.
const DAY_TITLES = {
  mcq: "حل أسئلة اختيار من متعدد ({paper})",
  written: "حل أسئلة مقالية ({paper})",
  practical: "أسئلة المهارات العملية ({paper})",
  revisit: "إعادة حل الأسئلة اللي غلط فيها",
  timed: "حل بالتوقيت: 20 سؤال في 20 دقيقة",
  timedset: "حل بالتوقيت ({paper})",
  practice: "حل أسئلة {paper}",
  review: "يوم مراجعة: راجع الأسئلة اللي غلطت فيها",
};

// buildPlan() puts the paper in the day's link (...&paper=paper_2). Turn it into "Paper 2".
function paperOfDay(day) {
  try {
    const query = String(day.link ?? "").split("?")[1] ?? "";
    const paper = new URLSearchParams(query).get("paper");
    return paper ? paperShort(paper) : "";
  } catch {
    return "";
  }
}

const topicLine = (c) => ({
  code: clip(c.topic.code, 12),
  title: clip(c.topic.title),
  attempts: c.attempts,
  accuracy: c.accuracy,
});

// stats   = computeStats(...) (what the dashboard uses)
// plan    = buildPlan(...) (an array of 7 days) or null
// challenge = { score, total } when the student has just done the 5-question challenge, otherwise null
// answers = the student's answers (only used to count the fully correct ones)
export function buildSnapshot(stats, plan, challenge = null, answers = []) {
  const correct = answers.filter((a) => a.is_correct).length;

  // Strengths and weaknesses are only named for chapters with a little evidence (as the printed parent report does)
  const eligible = stats.byTopic.filter((c) => c.attempts >= MIN_FOR_RANKING);
  const pool = eligible.length ? eligible : stats.byTopic;
  const best = [...pool].sort((a, b) => b.adjusted - a.adjusted);
  const strengths = best.filter((c) => c.accuracy >= 65).slice(0, MAX_WORDS);
  const strongIds = new Set(strengths.map((c) => c.topic.id));
  const weaknesses = [...best]
    .reverse()
    .filter((c) => c.adjusted < 80 && !strongIds.has(c.topic.id))
    .slice(0, MAX_WORDS);

  const topics = [...stats.byTopic]
    .sort((a, b) => a.topic.chapter_number - b.topic.chapter_number)
    .slice(0, MAX_TOPICS)
    .map(topicLine);

  const days =
    stats.attempts >= MIN_ATTEMPTS && Array.isArray(plan) && plan.length > 0
      ? plan.slice(0, 7).map((d) => ({
          day: d.index,
          kind: d.kind,
          title: (DAY_TITLES[d.kind] ?? DAY_TITLES.review).replace("{paper}", paperOfDay(d)).replace("()", "").replace("  ", " ").trim(),
          minutes: d.minutes,
          topics: d.chapter ? [clip(d.chapter.topic.title)] : [],
        }))
      : null;

  return {
    version: SNAPSHOT_VERSION,
    generatedAt: new Date().toISOString(),
    totals: {
      answered: stats.attempts,
      correct,
      accuracy: stats.accuracy ?? 0,
      marks: stats.marks,
      maxMarks: stats.maxMarks,
      unique: stats.unique,
      streak: stats.streak,
      weekCount: stats.weekCount,
      activeDays: stats.week.filter((d) => d.count > 0).length,
    },
    topics,
    strengths: strengths.map(topicLine),
    weaknesses: weaknesses.map(topicLine),
    challenge:
      challenge && Number.isFinite(challenge.total) && challenge.total > 0
        ? { score: Math.max(0, Math.round(challenge.score)), total: Math.round(challenge.total) }
        : null,
    plan: days,
  };
}

// Loads the student's results and builds a fresh snapshot. Throws when the results cannot be loaded.
// Returns { snapshot, stats }.
export async function loadSnapshot(board, challenge = null, scope = null) {
  const [answers, topics] = await Promise.all([fetchAnswers(board), fetchTopics(board)]);
  const stats = computeStats(answers, topics);
  let plan = null;
  if (stats.attempts >= MIN_ATTEMPTS) {
    plan = buildPlan(pickFocus(rankChapters(stats, topics, board), 4), board, new Date(), scope);
  }
  return { snapshot: buildSnapshot(stats, plan, challenge, answers), stats };
}

/* ------------------------------ the database calls ------------------------------ */

// A friendly message for the few things that can go wrong
function friendly(error) {
  const text = String(error?.message ?? "");
  if (/create_parent_share|schema cache|does not exist|parent_report_shares/i.test(text)) {
    return new Error("SETUP");
  }
  return new Error("FAILED");
}

// -> { token, expires_at, ref }. The same link is kept when one is already active.
export async function createShare(snapshot) {
  const { data, error } = await supabase.rpc("create_parent_share", { p_snapshot: snapshot });
  if (error || !data?.token) throw friendly(error);
  return data;
}

// "Send on WhatsApp" was pressed. Best effort: it only feeds the admin tab, so a failure is ignored.
export async function markSent() {
  try {
    await supabase.rpc("mark_parent_share_sent");
  } catch {
    /* ignore */
  }
}

// "Stop sharing": the old link stops working at once. Throws on failure.
export async function revokeShare() {
  const { error } = await supabase.rpc("revoke_parent_share");
  if (error) throw error;
}

// The student's own working link: null (none) or { ref, created_at, expires_at, sent_at, sent_count }.
// Returns undefined when it could not be checked (so screens can stay quiet instead of guessing).
export async function fetchMyShare() {
  try {
    const { data, error } = await supabase.rpc("my_parent_share");
    if (error) return undefined;
    return data ?? null;
  } catch {
    return undefined;
  }
}

/* ------------------------------ the WhatsApp message ------------------------------ */

export const MAX_MESSAGE_LENGTH = 700;

// The parent's number in WhatsApp format (digits, country code first). Egyptian numbers written locally
// (01012345678) become 201012345678, which wa.me needs. Returns "" when there is no usable number.
export function parentDigits(phone) {
  return normalizeWhatsApp(phone) ?? waDigits(phone);
}

const short = (text, max) => {
  const t = String(text ?? "").trim();
  return t.length > max ? `${t.slice(0, max - 1).trim()}…` : t;
};

// "سؤال" / "سؤالين" / "5 أسئلة" / "12 سؤال"
const questions = (n) => (n === 1 ? "سؤال" : n === 2 ? "سؤالين" : n <= 10 ? `${n} أسئلة` : `${n} سؤال`);

// "يوم" / "يومين" / "3 أيام" / "11 يوم"
const days = (n) => (n === 1 ? "يوم" : n === 2 ? "يومين" : n <= 10 ? `${n} أيام` : `${n} يوم`);

// The Arabic message the student sends to a parent. Always under 700 characters.
// It leads with effort (streak and questions solved), then says the report link holds this week's tip for the parent.
// The score and the weak chapter come last, and are dropped first when the message gets long.
export function buildWhatsappMessage(snapshot, firstName, link) {
  const totals = snapshot?.totals ?? {};
  const weak = snapshot?.weaknesses?.[0]?.title;
  const answered = Number(totals.answered) || 0;
  const week = Number(totals.weekCount) || 0;
  const streak = Number(totals.streak) || 0;
  const who = short(firstName, 20) || "ابنك";

  const solved =
    answered > 0
      ? `✅ حليت ${questions(answered)}${week > 0 && week < answered ? ` (${week} منهم الأسبوع ده)` : ""}`
      : null;

  const build = (withScore, withWeak) =>
    [
      "السلام عليكم 👋",
      `أنا ${who}، بذاكر OL Biology على Pasty وحبيت أطمنك على مجهودي 💪`,
      streak > 1 ? `🔥 ${days(streak)} مذاكرة ورا بعض` : streak === 1 ? "🔥 بدأت سلسلة مذاكرة يومية" : null,
      solved,
      withScore && answered > 0 ? `🎯 نسبة الإجابات الصحيحة ${totals.accuracy ?? 0}٪` : null,
      withWeak && weak ? `📌 الجزء اللي هركز عليه: ${short(weak, 40)}` : null,
      "",
      "جهزتلك تقريري وخطة مذاكرة لأسبوع في الرابط ده، وفيه كمان نصيحة الأسبوع: إزاي تدعمني في المذاكرة 💡",
      link,
      "",
      "نفسي تشتركلي في Pasty عشان أكمل باقي المنهج. شكراً ❤️",
    ]
      .filter((line) => line !== null)
      .join("\n");

  for (const [score, weakLine] of [[true, true], [true, false], [false, false]]) {
    const text = build(score, weakLine);
    if (text.length <= MAX_MESSAGE_LENGTH) return text;
  }
  return build(false, false);
}

// https://wa.me/<number>?text=...   (or https://wa.me/?text=... when there is no parent number: WhatsApp then asks who to send to)
export function whatsappUrl(parentPhone, text) {
  const digits = parentDigits(parentPhone);
  return `https://wa.me/${digits ? `${digits}` : ""}?text=${encodeURIComponent(text)}`;
}

// The public link a parent opens. Built from the address the site is running on, never a fixed domain.
export const parentLink = (token) => `${window.location.origin}/p/${token}`;
