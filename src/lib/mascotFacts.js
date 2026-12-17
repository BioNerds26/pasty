// src/lib/mascotFacts.js
//
// What Dodo reads before she says anything. Her job is to answer the one question a student cannot
// answer for himself - "what should I revise right now?" - so she reads the two places that hold
// the answer: public.topic_mastery (the same per-chapter numbers the dashboard shows, a view over
// the student's own answers, protected by row-level security) and his own answers in the chapter
// she is about to name.
//
// public.revision_plans is NOT read: the table exists but it is empty and nothing in the app writes
// it, so a sentence built on it would be silent for every student on the site.
//
// One read per page load, on the first tap, never on page load: a mascot must not make the
// dashboard slower for the students who never touch her.
import { supabase } from "./supabase";

let cache = null; // { key, promise }

// A chapter needs this many answers before it can be called someone's weakest: the same evidence
// bar the revision planner uses (src/lib/planner.js MIN_ATTEMPTS), so she never calls a chapter
// weak on the strength of one unlucky question.
export const WEAK_MIN_ATTEMPTS = 5;
// Below this accuracy a chapter is worth revising. The planner's own target is 85 for an A*, and
// its band for "needs work" starts under 80.
export const WEAK_ACCURACY = 80;

const isFullMarks = (row) => {
  const max = Number(row?.question?.max_marks);
  if (row?.marks_awarded != null && max > 0) return Number(row.marks_awarded) >= max;
  return Boolean(row?.is_correct);
};

// The questions in a set of answers whose latest answer did not earn full marks: what is left to
// put right. Answers arrive newest first, so the first row seen for a question is its latest.
function countToFix(rows) {
  const seen = new Set();
  let toFix = 0;
  for (const row of rows) {
    if (seen.has(row.question_id)) continue;
    seen.add(row.question_id);
    if (!isFullMarks(row)) toFix += 1;
  }
  return toFix;
}

async function fetchMastery() {
  const { data, error } = await supabase
    .from("topic_mastery")
    .select("topic_id, attempts, correct, accuracy_pct, last_attempt_at");
  if (error) throw error;
  return data ?? [];
}

async function fetchTopics(board) {
  const { data, error } = await supabase
    .from("topics")
    .select("id, chapter_number, title")
    .eq("board", board);
  if (error) throw error;
  return data ?? [];
}

async function fetchAnswersIn(topicId) {
  const { data, error } = await supabase
    .from("user_answers")
    .select("question_id, is_correct, marks_awarded, attempted_at, question:questions!inner(topic_id, max_marks)")
    .eq("question.topic_id", topicId)
    .order("attempted_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

async function fetchRecentAnswers() {
  const { data, error } = await supabase
    .from("user_answers")
    .select("question_id, is_correct, marks_awarded, attempted_at, question:questions!inner(topic_id, max_marks)")
    .order("attempted_at", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data ?? [];
}

// -> { attempts, weak: { topicId, title, accuracy, toFix } | null, missed }
export async function loadMascotFacts(board, version = 0) {
  if (!board) return null;
  const key = `${board}|${version}`;
  if (cache?.key === key) return cache.promise;

  const promise = (async () => {
    const [mastery, topics] = await Promise.all([fetchMastery(), fetchTopics(board)]);
    const attempts = mastery.reduce((n, m) => n + (Number(m.attempts) || 0), 0);
    if (!attempts) return { attempts: 0, weak: null, missed: 0 };

    const byId = new Map(topics.map((t) => [t.id, t]));
    const weakRow = mastery
      .filter((m) => byId.has(m.topic_id))
      .filter((m) => Number(m.attempts) >= WEAK_MIN_ATTEMPTS && Number(m.accuracy_pct) < WEAK_ACCURACY)
      .sort((a, b) => Number(a.accuracy_pct) - Number(b.accuracy_pct) || Number(b.attempts) - Number(a.attempts))[0];

    if (weakRow) {
      const topic = byId.get(weakRow.topic_id);
      const rows = await fetchAnswersIn(weakRow.topic_id);
      return {
        attempts,
        weak: {
          topicId: topic.id,
          title: topic.title,
          accuracy: Math.round(Number(weakRow.accuracy_pct)),
          toFix: countToFix(rows),
        },
        missed: 0,
      };
    }

    const rows = await fetchRecentAnswers();
    return { attempts, weak: null, missed: countToFix(rows) };
  })().catch(() => {
    // A failed read means she has nothing true to say, which is a valid answer: react, stay quiet.
    cache = null;
    return null;
  });

  cache = { key, promise };
  return promise;
}

// Called when the account's answers change behind the page (guest answers saved at signup).
export function clearMascotFacts() {
  cache = null;
}
