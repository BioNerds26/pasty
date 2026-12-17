import { chapterLabel } from "./analytics";
import { REPORT_REVIEW_NOTE } from "./copyClaims.js";
import { MIN_CHAPTER_EVIDENCE } from "./nextStudy";
import { boardLabel } from "./practice";

// A chapter needs the same five answers the student's own screens ask for before a parent is told it
// needs work (MIN_CHAPTER_EVIDENCE in nextStudy.js). One wrong answer is noise, and a parent acts on
// what this report says.
const MIN_FOR_RANKING = MIN_CHAPTER_EVIDENCE;

export function buildReport(stats) {
  const eligible = stats.byTopic.filter((c) => c.attempts >= MIN_FOR_RANKING);
  const byScore = [...eligible].sort((a, b) => b.adjusted - a.adjusted);

  // Split on the same 80% line the student's own screens use for "strong" (bandOf in planner.js).
  // The old split took the top half as strengths whatever their score, so a student with one judged
  // chapter at 40% was reported to his parent as "Results are strong".
  const strongest = byScore.filter((c) => c.adjusted >= 80).slice(0, 2);
  const weakest = byScore.filter((c) => c.adjusted < 80).reverse().slice(0, 2);

  let focus;
  if (stats.attempts === 0) {
    focus = "Start with a first practice session so Pasty can find the chapters that need work.";
  } else if (eligible.length === 0) {
    // Answered, but no chapter has enough answers to judge: say that rather than name a chapter.
    focus =
      "There are not enough answers on any one chapter yet to say what needs work. A few more questions on the same chapter will make this clear.";
  } else if (weakest.length === 0) {
    focus = "Results are strong. Keep practising mixed questions and timed papers to stay at this level.";
  } else {
    const names = weakest.map((c) => c.topic.title).join(" and ");
    focus = `Revise ${names}. Practise questions on ${
      weakest.length > 1 ? "these chapters" : "this chapter"
    } this week and ${REPORT_REVIEW_NOTE}.`;
  }

  return { strongest, weakest, focus, enoughEvidence: eligible.length > 0 };
}

/* ------------------------------ parent-friendly helpers ------------------------------ */

// Text that means "nothing was entered" (the signup forms offer "Other" as a year, and old rows hold dashes or test text)
const PLACEHOLDERS = new Set([
  "other", "others", "n/a", "na", "none", "null", "undefined", "unknown", "not specified", "not set", "test", "tbd",
  "-", "--", "---", "—", "–", ".", "..", "...", "?", "??",
  "اخرى", "أخرى", "غير محدد", "لا يوجد", "مفيش", "لا شيء",
]);

// Returns the cleaned text, or "" when the value is empty, null, "Other" or any placeholder / junk.
// needsLetter: a school must contain a real letter (so "123" or "---" is dropped); a year may be just "10".
export function cleanMeta(value, { needsLetter = false } = {}) {
  if (value == null) return "";
  const text = String(value).replace(/\s+/g, " ").trim();
  if (text.length < 2) return "";
  if (PLACEHOLDERS.has(text.toLowerCase())) return "";
  if (!/[\p{L}\p{N}]/u.test(text)) return "";
  if (needsLetter && !/\p{L}/u.test(text)) return "";
  if (/^(.)\1+$/u.test(text)) return ""; // "aaaa", "xxx"
  return text;
}

// A calm, encouraging label for the overall score. null when there is no score yet.
export function scoreStatus(accuracy) {
  if (accuracy == null || !Number.isFinite(Number(accuracy))) return null;
  if (accuracy < 50) return { key: "foundation", en: "Building foundation", ar: "بنبني الأساس" };
  if (accuracy < 75) return { key: "steady", en: "Steady progress", ar: "تقدم ثابت" };
  return { key: "ready", en: "Exam-ready", ar: "جاهز للامتحان" };
}

export const SUPPORT_TITLE = "كيف تدعم المذاكرة هذا الأسبوع؟";
const LOW_WEEK = 10; // fewer questions than this in 7 days = low activity

// The weekly parenting tip, in Egyptian Arabic, chosen from the student's numbers.
// input: { weekCount }, and nothing else. Only activity is used, because activity is the one number
// the report actually has: admin_weekly_stats() returns no streak, and the accuracy already has its
// own line on the page. A tip chosen on either would be describing a figure nobody checked.
// The tip never names the student and never says anything about effort, diligence, commitment or
// ability. None of those can be read off a count, and this is a page a parent keeps.
// -> { key, paragraphs: string[], phrase }. Plain strings only (React escapes them).
export function buildSupportTip({ weekCount = null } = {}) {
  const weekKnown = weekCount != null;

  // 1) very little practice this week: no blame, no comparison, one tiny shared step
  if (weekKnown && weekCount < LOW_WEEK) {
    return {
      key: "gentle",
      paragraphs: [
        "الأسبوع ده المذاكرة كانت قليلة، وده طبيعي بيحصل مع أي طالب. الأفضل نتجنب اللوم أو المقارنة بحد تاني، لأنهم بيقللوا الحماس.",
        "جرّبوا جلسة صغيرة سوا: 10 دقايق بس، على موضوع واحد صغير. البداية الصغيرة بترجّع العادة.",
      ],
      phrase: "تعالى نراجع سوا 10 دقايق في موضوع صغير، من غير أي ضغط",
    };
  }

  // 2) default: review the missed questions with the videos
  return {
    key: "steady",
    paragraphs: [
      "خلي التركيز على الغلطات مش على الدرجة.",
      "اقعدوا سوا وراجعوا الأسئلة اللي غلط فيها مع فيديوهات الشرح على Pasty. فهم الغلطة مرة واحدة أنفع من حل عشرة أسئلة تانية.",
    ],
    phrase: "تعالى نشوف الأسئلة اللي غلطت فيها ونفهمها سوا بالفيديو",
  };
}

const line = (c) => `${chapterLabel(c.topic)} (${c.accuracy}%)`;

export function buildSummaryText(profile, stats, report) {
  const status = scoreStatus(stats.accuracy);
  const header = [
    cleanMeta(profile.school, { needsLetter: true }),
    cleanMeta(profile.school_year),
    boardLabel(profile.board),
  ]
    .filter(Boolean)
    .join(" | ");
  const rows = [
    `Pasty progress report for ${profile.full_name}`,
    ...(header ? [header] : []),
    "",
    `Day streak: ${stats.streak}`,
    `Questions solved: ${stats.attempts} (${stats.weekCount} in the last 7 days)`,
    `Overall score: ${stats.accuracy == null ? "no answers yet" : `${stats.accuracy}%${status ? ` · ${status.en}` : ""}`}`,
    "",
    `Strongest: ${report.strongest.length ? report.strongest.map(line).join(", ") : "not enough data yet"}`,
    `Needs work: ${
      report.weakest.length
        ? report.weakest.map(line).join(", ")
        : report.enoughEvidence
          ? "nothing urgent"
          : "not enough answers yet to say"
    }`,
    "",
    `Recommended focus: ${report.focus}`,
  ];
  return rows.join("\n");
}

// wa.me wants the number in international format with digits only (no + or leading 00)
export function whatsAppUrl(phone, text) {
  const digits = String(phone || "")
    .replace(/\D/g, "")
    .replace(/^00/, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
