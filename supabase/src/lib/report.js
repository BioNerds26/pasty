import { chapterLabel } from "./analytics";
import { boardLabel } from "./practice";

// Chapters with fewer answers than this are ignored when naming strengths and weaknesses
const MIN_FOR_RANKING = 2;

export function buildReport(stats) {
  const eligible = stats.byTopic.filter((c) => c.attempts >= MIN_FOR_RANKING);
  const pool = eligible.length ? eligible : stats.byTopic;
  const best = [...pool].sort((a, b) => b.adjusted - a.adjusted);

  const n = best.length;
  const strongCount = n === 0 ? 0 : n === 1 ? 1 : Math.min(2, Math.floor(n / 2));
  const strongest = best.slice(0, strongCount);
  const weakest = best
    .slice(strongCount)
    .reverse()
    .slice(0, 2)
    .filter((c) => c.adjusted < 80);

  let focus;
  if (stats.attempts === 0) {
    focus = "Start with a first practice session so Pasty can find the chapters that need work.";
  } else if (weakest.length === 0) {
    focus = "Results are strong. Keep practising mixed questions and timed papers to stay at this level.";
  } else {
    const names = weakest.map((c) => c.topic.title).join(" and ");
    focus = `Revise ${names}. Practise questions on ${
      weakest.length > 1 ? "these chapters" : "this chapter"
    } this week and review each mistake with the video explanations.`;
  }

  return { strongest, weakest, focus };
}

const line = (c) => `${chapterLabel(c.topic)} (${c.accuracy}%)`;

export function buildSummaryText(profile, stats, report) {
  const rows = [
    `Pasty progress report for ${profile.full_name}`,
    [profile.school, profile.school_year, boardLabel(profile.board)].filter(Boolean).join(" | "),
    "",
    `Overall score (marks earned out of marks available): ${stats.accuracy == null ? "no answers yet" : `${stats.accuracy}%`}`,
    `Questions solved in the last 7 days: ${stats.weekCount}`,
    `Day streak: ${stats.streak}`,
    "",
    `Strongest: ${report.strongest.length ? report.strongest.map(line).join(", ") : "not enough data yet"}`,
    `Needs work: ${report.weakest.length ? report.weakest.map(line).join(", ") : "nothing urgent"}`,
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
