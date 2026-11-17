import { normalizeWhatsApp, whatsAppLink } from "./weeklyReport";
import { supabase } from "./supabase";

// The 5-Minute Challenge: a short Chapter 1 diagnostic every new student does first.

export const CHALLENGE_SIZE = 5;
export const SUBSCRIPTION_CONTACT = "01092855505";
export const SITE_URL = "https://pasty.site";

const shuffled = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// 5 Chapter 1 questions. Questions the student has not solved yet come first (and quick multiple-choice
// ones before written ones); already-solved ones only fill the gaps.
export async function fetchChallengeSet(board) {
  const { data: topics, error: topicError } = await supabase
    .from("topics")
    .select("id")
    .eq("board", board)
    .eq("chapter_number", 1);
  if (topicError) throw topicError;
  const ids = (topics ?? []).map((t) => t.id);
  if (ids.length === 0) return [];

  const [questions, answers] = await Promise.all([
    supabase.from("questions").select("*").eq("board", board).eq("is_published", true).in("topic_id", ids).limit(300),
    supabase.from("user_answers").select("question_id").limit(2000),
  ]);
  if (questions.error) throw questions.error;

  const solved = new Set((answers.data ?? []).map((a) => a.question_id));
  const rank = (q) => (solved.has(q.id) ? 2 : 0) + (q.format === "mcq" ? 0 : 1);
  // shuffle first, then a stable sort by rank: random order inside each group
  return shuffled(questions.data ?? [])
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, CHALLENGE_SIZE);
}

// Numbers for the result screen. results: question id -> correct | partial | wrong; drafts: saved answers.
export function challengeStats(questions, results, drafts) {
  let got = 0;
  let max = 0;
  let correct = 0;
  for (const q of questions) {
    const m = Number(q.max_marks) > 0 ? Number(q.max_marks) : 1;
    max += m;
    const label = results[q.id];
    if (!label) continue;
    let earned;
    if (q.format !== "mcq" && drafts?.[q.id]?.selfMarks != null) earned = Math.min(m, Number(drafts[q.id].selfMarks));
    else earned = label === "correct" ? m : label === "partial" ? Math.floor(m / 2) : 0;
    got += earned;
    if (label === "correct") correct += 1;
  }
  return {
    got,
    max,
    correct,
    answered: Object.keys(results).length,
    total: questions.length,
    accuracy: max ? Math.round((got / max) * 100) : 0,
  };
}

// Skipping the welcome screen is allowed, but it comes back the next day
const skipKey = (userId) => `pasty_challenge_skip_${userId}`;
export function skipChallenge(userId) {
  try {
    localStorage.setItem(skipKey(userId), String(Date.now()));
  } catch {
    /* ignore */
  }
}
export function challengeSkipped(userId) {
  try {
    const at = Number(localStorage.getItem(skipKey(userId)));
    return Boolean(at) && Date.now() - at < 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

// The WhatsApp message the student sends to their parent (Arabic first, English below)
export function parentMessage(profile, stats) {
  const name = profile?.full_name || "";
  return [
    "السلام عليكم 👋",
    `أنا ${name}. خلصت تحدي الـ 5 دقائق في IGCSE Biology على منصة Pasty ✅`,
    `النتيجة: ${stats.got} / ${stats.max} · الدقة: ${stats.accuracy}%`,
    "Pasty جهّز لي خطة دراسة مخصصة ليا، توفّر وقت المذاكرة وتساعدني أوصل لتقدير A* في الأحياء.",
    "ممكن تشتركلي علشان أبدأ الخطة؟ 🙏",
    `الموقع: ${SITE_URL}`,
    `للاشتراك (فودافون كاش / واتساب): ${SUBSCRIPTION_CONTACT}`,
    "",
    "———",
    "",
    `Hello! This is ${name}. I just finished the 5-Minute Challenge for IGCSE Biology on Pasty ✅`,
    `My result: ${stats.got} / ${stats.max} marks · Accuracy: ${stats.accuracy}%`,
    "Pasty has built a personalised study plan for me that saves study time and helps me secure an A* in IGCSE Biology.",
    "Could you please subscribe for me so I can start the plan? 🙏",
    `Website: ${SITE_URL}`,
    `Subscription contact: ${SUBSCRIPTION_CONTACT}`,
  ].join("\n");
}

// wa.me link to the parent's saved number, or the plain share link when no usable number is saved
export function parentWhatsAppUrl(profile, stats) {
  const text = parentMessage(profile, stats);
  const digits = normalizeWhatsApp(profile?.parent_phone);
  return digits ? whatsAppLink(digits, text) : `https://wa.me/?text=${encodeURIComponent(text)}`;
}
