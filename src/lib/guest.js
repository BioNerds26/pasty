import { canRemarkFromStoredAnswer, cleanGuestAnswers } from "./guestResult.js";
import { resolveQuestionKind } from "./questionKind.js";
import { BOARD_CONFIG } from "./practice";
import { supabase } from "./supabase";

// Guest practice (/try): a visitor without an account solves free questions. Their progress lives only on their
// device, in localStorage under GUEST_KEY. When they register, migrateGuestAnswers() copies the answers to their account.
//
// What is stored (every read and write is wrapped in try/catch, because storage can be blocked or full):
//   {
//     board:        "cambridge_0610" | "edexcel_4bi1",
//     startedAt:    1731900000000,                       // when the current set of questions started (ms)
//     questionIds:  ["uuid", ...],                       // the current set, in order
//     answers:      [answer, ...],                       // answers given in the current set (see below)
//     earlier:      [answer, ...]                        // answers from sets finished before "Try 5 new questions"
//   }
//
// An answer now carries what the question is worth, not just whether the card looked happy:
//   {
//     questionId: "uuid",
//     status:     "correct" | "partial" | "wrong",       // partial is its own state, never folded into a neighbour
//     marks:      1,                                     // marks the student was awarded
//     max:        3,                                     // marks the question is worth
//     selected:   "B" | undefined,                       // the option key, multiple choice only (used by migration)
//     at:         1731900000000                          // when they answered (ms)
//   }
// The key does NOT change for that. A record saved before marks were stored still says how each question went
// (the status word for a self-marked question, the option key for multiple choice), and the mark is only extra
// detail on the dot, so old sets keep working instead of being thrown away. Reading both shapes is
// cleanGuestAnswer() in guestResult.js.
// "earlier" is the only addition to the original shape: without it, tapping "Try 5 new questions" would throw away the
// first five answers before the visitor registers.

export const GUEST_KEY = "pasty_guest_v1";
export const GUEST_SET_SIZE = 5;
export const GUEST_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000; // entries older than 14 days are discarded
const MAX_ENTRIES = 400; // safety limit on how many answers are kept / migrated
const CHUNK = 50; // rows per insert when saving to the account

// The five questions a first-time visitor meets, in the order they meet them: easiest first, one
// per format. Pinned for the FIRST set only - "Try 5 new questions" goes back to the random
// shuffle, so a visitor who wants more still gets more instead of meeting the same five again.
// A board with no entry here keeps the random behaviour.
// Chosen for: published, visible to a logged-out visitor (checked with the anon key), chapters 1-2, no stem
// images, one per format, and every one of them marked by the app itself (mcq, matching, tick_table,
// complete_table, mcq_table) so a guest is never asked to score their own answer. The matching question asks
// for three lines from a single left box, which the component draws now: it was pinned away while a box could
// only hold one link, and it comes back now that a left box can carry several. Its stem is clean prose, not a
// flattened table.
//
// The mcq and the mcq_table were replaced: both of the ids they used to name (0610_s26_13_q2 and
// 0610_w21_12_q2) are published, but they sit past the 1000 rows the page can fetch, so pickFirstSet never saw
// them and every first set was silently three pinned questions plus two random ones. These two are inside that
// window, so the five a visitor meets are really the five written here.
export const GUEST_FIRST_SET = {
  cambridge_0610: [
    "b190705a-c128-4940-82b9-46ae113e1f10", // mcq           - naming a species with the binomial system
    "c0f94b02-8ad2-4382-bd77-dc02b82c050a", // matching      - three links from one box, sexual reproduction
    "171e240c-e3ba-4979-8818-1b4898544ca1", // tick_table    - three rows of arthropod groups
    "b45d1b5c-5ec7-48f4-9f82-fa750a19d516", // complete_table - two vertebrate groups
    "0df8b1eb-728b-4ec7-963b-d8393348f494", // mcq_table     - which features animal cells share with plant cells
  ],
};

const isBoard = (value) => typeof value === "string" && Object.prototype.hasOwnProperty.call(BOARD_CONFIG, value);
const isId = (value) => typeof value === "string" && value.length > 0 && value.length <= 64;

const cleanAnswers = (list, now) => cleanGuestAnswers(list, now, GUEST_MAX_AGE_MS, MAX_ENTRIES);

// The saved guest progress, checked and cleaned. null when there is none, it is damaged, or it is too old.
export function readGuest() {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const now = Date.now();
    const startedAt = Number(data?.startedAt);
    if (!data || !isBoard(data.board) || !Number.isFinite(startedAt) || now - startedAt > GUEST_MAX_AGE_MS) {
      localStorage.removeItem(GUEST_KEY);
      return null;
    }
    const questionIds = Array.isArray(data.questionIds) ? [...new Set(data.questionIds.filter(isId))] : [];
    return {
      board: data.board,
      startedAt,
      questionIds,
      answers: cleanAnswers(data.answers, now),
      earlier: cleanAnswers(data.earlier, now),
    };
  } catch {
    return null;
  }
}

// true = saved. false = the browser refused (private mode, full): the page still works, it just cannot resume.
export function writeGuest(state) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearGuest() {
  try {
    localStorage.removeItem(GUEST_KEY);
  } catch {
    /* nothing to do */
  }
}

// How many answers a guest has waiting to be saved to an account (all sets)
export function guestAnswerCount() {
  const g = readGuest();
  return g ? g.answers.length + g.earlier.length : 0;
}

// The board the guest practised (to preselect it on the signup page)
export function guestBoard() {
  return readGuest()?.board ?? null;
}

/* ------------------------------------------------------------------ */
/* Saving the answers to the new account                              */
/* ------------------------------------------------------------------ */

const running = new Map(); // userId -> promise, so two quick calls never save the same answers twice

const sameMoment = (a, b) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 1000;

const chunks = (list, size) => {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

// Inserts rows; duplicates and conflicts are ignored. Returns the number of rows it could not save for a real reason.
async function insertRows(rows) {
  let withDate = true;
  let failed = 0;

  for (const chunk of chunks(rows, CHUNK)) {
    const prepare = (list) => (withDate ? list : list.map(({ attempted_at, ...rest }) => rest));
    let { error } = await supabase.from("user_answers").insert(prepare(chunk));

    // The database may not allow writing attempted_at: save the answers anyway, dated now
    if (error && withDate && (error.code === "42501" || /attempted_at/i.test(error.message || ""))) {
      withDate = false;
      ({ error } = await supabase.from("user_answers").insert(prepare(chunk)));
    }

    // A duplicate in the group: save the rows one by one and skip the ones that already exist
    if (error && (error.code === "23505" || /duplicate|conflict/i.test(error.message || ""))) {
      for (const row of prepare(chunk)) {
        const one = await supabase.from("user_answers").insert(row);
        if (one.error && one.error.code !== "23505" && !/duplicate|conflict/i.test(one.error.message || "")) failed += 1;
      }
      continue;
    }
    if (error) failed += chunk.length;
  }
  return failed;
}

async function migrate(userId) {
  const state = readGuest();
  if (!state) return { saved: 0 };

  // Everything the guest answered (all sets), each question/time once
  const entries = [...state.earlier, ...state.answers];
  if (entries.length === 0) {
    clearGuest();
    return { saved: 0 };
  }

  // Never trust what was stored: load the real questions and work out right or wrong again
  const ids = [...new Set(entries.map((e) => e.questionId))];
  const byId = new Map();
  for (const part of chunks(ids, CHUNK)) {
    const { data, error } = await supabase
      .from("questions")
      .select("id, format, options, correct_option, max_marks")
      .in("id", part);
    if (error) return { saved: 0, error: true }; // keep the guest answers, try again next time
    for (const q of data) byId.set(q.id, q);
  }

  const now = Date.now();
  const rows = [];
  for (const e of entries) {
    const q = byId.get(e.questionId);
    if (!q) continue; // removed, locked, or another board: skip
    // A question the visitor answered by picking a key can be re-marked here. That is multiple
    // choice, and a bank-selection row, whose kind lives in options.type rather than in format.
    const kind = resolveQuestionKind(q);
    if (!canRemarkFromStoredAnswer({ format: q.format, kind }, e)) continue;
    const correct = String(e.selected) === String(q.correct_option);
    rows.push({
      user_id: userId,
      question_id: q.id,
      selected_option: e.selected,
      is_correct: correct,
      marks_awarded: correct ? (Number(q.max_marks) > 0 ? Number(q.max_marks) : 1) : 0,
      marking_status: "auto_marked",
      attempted_at: new Date(Math.min(Number(e.at), now)).toISOString(), // keep the time they really answered
    });
  }

  if (rows.length === 0) {
    clearGuest();
    return { saved: 0 };
  }

  // Skip answers that are already saved (a retry after a half-finished save must not create duplicates)
  const existing = [];
  for (const part of chunks([...new Set(rows.map((r) => r.question_id))], CHUNK)) {
    const { data, error } = await supabase
      .from("user_answers")
      .select("question_id, attempted_at")
      .eq("user_id", userId)
      .in("question_id", part);
    if (error) return { saved: 0, error: true };
    existing.push(...data);
  }

  const fresh = rows.filter(
    (r) => !existing.some((x) => x.question_id === r.question_id && sameMoment(x.attempted_at, r.attempted_at))
  );

  const failed = fresh.length > 0 ? await insertRows(fresh) : 0;
  if (failed > 0) return { saved: fresh.length - failed, error: true };

  clearGuest();
  return { saved: fresh.length };
}

// Copies the guest's answers into the logged-in student's account. Safe to call many times:
//  - it only works while guest answers exist, and clears them once everything is saved
//  - it checks what is already saved, so nothing is added twice
//  - if anything goes wrong the guest answers stay on the device and the next call tries again
// Returns { saved: number, error?: true }. It never throws.
export function migrateGuestAnswers(userId) {
  if (!userId) return Promise.resolve({ saved: 0 });
  if (running.has(userId)) return running.get(userId);

  const job = migrate(userId)
    .catch(() => ({ saved: 0, error: true }))
    .finally(() => running.delete(userId));
  running.set(userId, job);
  return job;
}
