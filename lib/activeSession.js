// The practice session a student has started but not finished, kept in this browser so the
// dashboard can offer "Continue Practicing". One entry per student: pasty_active_session_<user id>.
//
//   { sessionTitle, questionIds, currentIndex, answers, drafts, mode, style, board, updatedAt }
//
//   answers  question id -> "correct" | "partial" | "wrong"   (what the student has finished)
//   drafts   question id -> the saved answer state, so the question looks the same after resuming

const keyFor = (userId) => `pasty_active_session_${userId}`;
const MAX_BYTES = 450_000; // localStorage is small; drop the drafts before the whole save fails

export function clearActiveSession(userId) {
  if (!userId) return;
  try {
    localStorage.removeItem(keyFor(userId));
  } catch {
    /* private window or blocked storage: nothing to clear */
  }
}

export function saveActiveSession(userId, session) {
  if (!userId) return;
  try {
    let text = JSON.stringify(session);
    if (text.length > MAX_BYTES) text = JSON.stringify({ ...session, drafts: {} });
    localStorage.setItem(keyFor(userId), text);
  } catch {
    /* storage full or blocked: resuming is a convenience, so fail quietly */
  }
}

// How far along a saved session is
export function progressOf(session) {
  const total = session.questionIds.length;
  const answered = Object.keys(session.answers).length;
  return { total, answered, position: Math.min(Math.max(session.currentIndex, 0) + 1, total) };
}

// The saved session for this student, or null if there is none, it belongs to another exam board,
// it is damaged, or every question is already answered.
export function readActiveSession(userId, board) {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(keyFor(userId));
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || typeof s !== "object") return null;
    if (s.board !== board) return null;
    if (!Array.isArray(s.questionIds) || s.questionIds.length === 0) return null;
    const session = {
      sessionTitle: typeof s.sessionTitle === "string" ? s.sessionTitle : "Practice session",
      questionIds: s.questionIds,
      currentIndex: Number.isInteger(s.currentIndex) ? s.currentIndex : 0,
      answers: s.answers && typeof s.answers === "object" ? s.answers : {},
      drafts: s.drafts && typeof s.drafts === "object" ? s.drafts : {},
      mode: typeof s.mode === "string" ? s.mode : "classified",
      style: s.style === "exam" ? "exam" : "tutor",
      board: s.board,
      updatedAt: Number(s.updatedAt) || 0,
    };
    return progressOf(session).answered < session.questionIds.length ? session : null;
  } catch {
    return null;
  }
}
