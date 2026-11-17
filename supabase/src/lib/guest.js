import { supabase } from "./supabase";

// Guest practice: a visitor with no account solves up to 5 free Chapter 1 questions.
// Everything lives in sessionStorage (it disappears when the browser tab is closed). If they sign up right
// afterwards, the answers are copied into their account (migrateGuestAnswers).

const KEY = "pasty_guest_practice";
export const GUEST_QUESTION_COUNT = 5;

/*
  Stored shape:
  { board, questionIds: [..], answers: [{ question_id, selected_option, is_correct, marks_awarded, time_spent_seconds }] }
*/

export function readGuest() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const g = JSON.parse(raw);
    if (!g || typeof g.board !== "string" || !Array.isArray(g.questionIds) || !Array.isArray(g.answers)) return null;
    return g;
  } catch {
    return null;
  }
}

export function writeGuest(guest) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(guest));
  } catch {
    /* blocked storage: the practice still works, it just can't be carried over to an account */
  }
}

export function clearGuest() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

const shuffled = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// The Chapter 1 chapter of a board, plus up to 5 random multiple-choice questions from it.
// Guests are only allowed to read Chapter 1 by the database itself (see supabase/growth-funnel.sql).
export async function fetchGuestSet(board) {
  const { data: topics, error: topicError } = await supabase
    .from("topics")
    .select("id, board, chapter_number, title")
    .eq("board", board)
    .eq("chapter_number", 1);
  if (topicError) throw topicError;
  if (!topics?.length) return { topic: null, questions: [] };

  const { data, error } = await supabase
    .from("questions")
    .select("*")
    .eq("board", board)
    .eq("format", "mcq")
    .eq("is_published", true)
    .in("topic_id", topics.map((t) => t.id))
    .limit(200);
  if (error) throw error;

  return { topic: topics[0], questions: shuffled(data ?? []).slice(0, GUEST_QUESTION_COUNT) };
}

// The same questions again, in the order they were first shown (to continue after a page refresh)
export async function fetchGuestQuestionsById(ids) {
  const { data, error } = await supabase.from("questions").select("*").in("id", ids);
  if (error) throw error;
  const byId = new Map((data ?? []).map((q) => [q.id, q]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

// Score card numbers
export function summarize(questions, answers) {
  const byId = new Map(answers.map((a) => [a.question_id, a]));
  let got = 0;
  let max = 0;
  const missed = [];
  for (const q of questions) {
    const m = Number(q.max_marks) > 0 ? Number(q.max_marks) : 1;
    max += m;
    const a = byId.get(q.id);
    if (a?.is_correct) got += m;
    else missed.push(q);
  }
  const correct = questions.filter((q) => byId.get(q.id)?.is_correct).length;
  return { got, max, correct, total: questions.length, accuracy: max ? Math.round((got / max) * 100) : 0, missed };
}

// Feedback line for a score
export function feedbackFor(accuracy) {
  if (accuracy >= 80) return { label: "Strong start", text: "You already know this chapter well. A personalised plan will take you from here to an A*." };
  if (accuracy >= 50) return { label: "Good foundation", text: "You have the basics. A few weak spots are costing you marks, and a focused plan fixes them fast." };
  return { label: "Room to grow", text: "This chapter needs some work, which is exactly what practice and a personal plan are for." };
}

// Copies the guest answers into the new account. Safe to call twice (the second call does nothing).
// Only answers for the same exam board are copied. Returns how many were saved.
let inFlight = null;
export function migrateGuestAnswers(userId, board) {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    const guest = readGuest();
    if (!guest || !userId || guest.board !== board || guest.answers.length === 0) return 0;
    const now = Date.now();
    const rows = guest.answers.map((a, i) => ({
      user_id: userId,
      question_id: a.question_id,
      selected_option: a.selected_option,
      is_correct: a.is_correct,
      marks_awarded: a.marks_awarded,
      time_spent_seconds: Math.max(0, Math.round(a.time_spent_seconds || 0)),
      attempted_at: new Date(now - (guest.answers.length - i) * 1000).toISOString(),
    }));
    const { error } = await supabase.from("user_answers").insert(rows);
    if (error) return 0; // keep the guest data; a later call may succeed
    clearGuest();
    return rows.length;
  })().finally(() => {
    inFlight = null;
  });
  return inFlight;
}
