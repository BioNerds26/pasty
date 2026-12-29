// The result of a guest practice set, kept apart from storage and the database so it can be tested on its own.
//
// The headline counts QUESTIONS: how many of the five were fully right. A question that earned some of its
// marks is its own state - amber - and is neither a win nor a zero. Marks are stored with every answer, so
// the three states are possible and so a later change to a mark headline would be a display decision rather
// than a data migration, but the headline does not use them: a student who did badly should not be shown a
// number that adds up what they lost.

export const GUEST_STATUSES = ["correct", "partial", "wrong"];

export const isGuestStatus = (value) => GUEST_STATUSES.includes(value);

// One number per question, so the dot and the mark it reports can never disagree about the same answer.
export function statusFromMarks(marks, max) {
  if (!(Number(max) > 0)) return "wrong";
  if (Number(marks) >= Number(max)) return "correct";
  return Number(marks) > 0 ? "partial" : "wrong";
}

// A stored answer, checked. Two shapes are read, so a set saved before marks were recorded still works:
//   { questionId, status, marks, max, selected?, at }  status: correct | partial | wrong
//   { questionId, selected, at }                      the older shape: for a self-marked question "selected"
//                                                     is the status word, for multiple choice it is the option
//                                                     key and the outcome comes from the row itself.
// The old "done" placeholder said nothing about how the question went. Such a record is kept but never reads
// as a win (see summariseGuestSet). Nothing writes "done" any more.
export function cleanGuestAnswer(a, now, maxAge) {
  if (!a || typeof a.questionId !== "string" || a.questionId.length === 0 || a.questionId.length > 64) return null;
  const at = Number(a.at);
  if (!Number.isFinite(at) || now - at > maxAge) return null; // too old (or not a real time)

  const out = { questionId: a.questionId, at: Math.min(at, now) };
  if (isGuestStatus(a.status)) out.status = a.status;
  else if (isGuestStatus(a.selected)) out.status = a.selected; // the older shape, self-marked question

  // An option key is one or two characters ("A", "B2"). Anything longer is a word, not a key.
  const key = typeof a.selected === "string" && a.selected.length > 0 && a.selected.length <= 2 ? a.selected : null;
  if (key && !isGuestStatus(key)) out.selected = key; // the option key: multiple choice only
  if (!out.status && !out.selected) return null; // nothing here says how the question went

  const max = Number(a.max);
  const marks = Number(a.marks);
  if (Number.isFinite(max) && max > 0 && Number.isFinite(marks) && marks >= 0) {
    out.marks = Math.min(marks, max);
    out.max = max;
  }
  return out;
}

// Which stored guest answers the account can re-mark after sign-up.
//
// A guest answer keeps what the visitor picked (`selected`), never the sentence they typed, so the
// account can only re-mark a question whose answer is a key it can compare with correct_option:
// multiple choice, and a rule-marked kind that is marked the same way (pick from a printed list).
// An equation answer has no key to compare, so re-marking it would turn a right answer into a zero;
// those answers are left behind rather than saved wrong.
export function canRemarkFromStoredAnswer(question, answer) {
  if (!question || !answer) return false;
  const selected = answer.selected;
  if (selected == null || String(selected).trim() === "") return false;
  if (question.format === "mcq") return true;
  return question.kind === "bank_selection";
}

export function cleanGuestAnswers(list, now, maxAge, limit = 400) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const a of list) {
    const clean = cleanGuestAnswer(a, now, maxAge);
    if (!clean) continue;
    const key = `${clean.questionId}|${clean.at}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out.slice(-limit);
}

const marksFor = (question) => {
  const max = Number(question?.max_marks);
  return max > 0 ? max : 1;
};

// What the visitor scored on one set.
//   total    questions in the set (the headline denominator: 5)
//   correct  questions answered fully right
//   percent  correct / total, rounded
//   rows     one entry per question: { id, state, marks, max }, state = correct | partial | wrong | skipped
//            marks is the mark the answer recorded, or null when the record does not carry one
//   counts   how many questions fell into each state
// Multiple choice is re-checked against the live row rather than trusted, because the row can be corrected
// after the visitor answered. Everything else is self-marked, so the state the student was shown stands.
export function summariseGuestSet(questions, answers) {
  const byId = new Map((answers ?? []).map((a) => [a.questionId, a]));
  const rows = [];
  const counts = { correct: 0, partial: 0, wrong: 0, skipped: 0 };

  for (const q of questions ?? []) {
    const max = marksFor(q);
    const a = byId.get(q?.id);

    if (!a) {
      counts.skipped += 1;
      rows.push({ id: q?.id, state: "skipped", marks: null, max });
      continue;
    }

    const multipleChoice = q?.format === "mcq" || q?.format === "mcq_table";
    let state;
    if (multipleChoice) {
      state = String(a.selected) === String(q.correct_option) ? "correct" : "wrong";
    } else {
      state = isGuestStatus(a.status) ? a.status : "wrong"; // no readable outcome is never a win
    }

    const marks = Number.isFinite(Number(a.marks)) ? Math.min(Number(a.marks), max) : null;
    counts[state] += 1;
    rows.push({ id: q?.id, state, marks, max });
  }

  const total = rows.length;
  const correct = counts.correct;
  const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
  return { total, correct, percent, rows, counts };
}

/* ------------------------------------------------------------------ */
/* Where the marks went                                               */
/* ------------------------------------------------------------------ */

// The formats the app marks itself: the answer is compared to what the row stores, so a visitor with no
// account can be told exactly what they lost. A written answer is self-marked against the mark scheme,
// which is a different promise, so it is not in this list and the free five never rely on it.
export const AUTO_MARKED_FORMATS = ["mcq", "mcq_table", "matching", "tick_table", "complete_table"];

export const isAutoMarked = (question) => AUTO_MARKED_FORMATS.includes(String(question?.format ?? ""));

// The questions of one set the visitor did not get fully right, with the question row itself so the page
// can name the paper and show the mark scheme. A skipped question is counted in the dots but never listed
// here: there is no answer of theirs to explain.
export function missRows(questions, answers) {
  const { rows } = summariseGuestSet(questions, answers);
  const byId = new Map((questions ?? []).map((q) => [q?.id, q]));
  const out = [];
  for (const row of rows) {
    if (row.state === "correct" || row.state === "skipped") continue;
    const question = byId.get(row.id);
    if (!question) continue;
    out.push({ question, state: row.state, marks: row.marks, max: row.max });
  }
  return out;
}

// The same misses grouped by the chapter they came from, earliest chapter first, so the result screen can
// say where the marks went instead of only how many. A question with no chapter is its own last group.
export function missesByChapter(questions, answers) {
  const groups = [];
  const index = new Map();
  for (const miss of missRows(questions, answers)) {
    const number = Number(miss.question?.topic?.chapter_number);
    const hasChapter = Number.isFinite(number);
    const key = hasChapter ? `c${number}` : "c?";
    let group = index.get(key);
    if (!group) {
      group = {
        chapterNumber: hasChapter ? number : null,
        chapterTitle: String(miss.question?.topic?.title ?? "").trim() || null,
        misses: [],
      };
      index.set(key, group);
      groups.push(group);
    }
    group.misses.push(miss);
  }
  return groups.sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999));
}
