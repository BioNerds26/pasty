// src/lib/sourceCode.js
//
// The bank's question code, e.g. 0610_s26_31_q1_d or 0610_w24_33_q3_bii.
//
//   board prefix   0610            (cambridge_0610), 4bi1 (edexcel_4bi1)
//   session        s = May/June, w = Oct/Nov, m = Feb/March, j = January
//   year           two digits
//   paper          paper number with the variant appended: paper_3 + variant 1 = "31"
//   question       q<number>
//   sub label      lower case, letters and digits only: "b(ii)" = "bii", "(i)" = "i"
//
// The code is derived, never invented: without a board, a year, a paper and a question
// number there is no code, which is what keeps a non-past-paper row (a topical question, a
// draft) from being given a plausible-looking one.

const BOARD_PREFIX = {
  cambridge_0610: "0610",
  cambridge_0625: "0625",
  cambridge_0620: "0620",
  edexcel_4bi1: "4bi1",
};

const SESSION_LETTER = {
  feb_mar: "m",
  may_jun: "s",
  oct_nov: "w",
  jan: "j",
};

export const boardPrefix = (board) => BOARD_PREFIX[board] ?? "";

export const sessionLetter = (session) => SESSION_LETTER[session] ?? "";

export function compactSubLabel(subLabel) {
  return String(subLabel ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

// form: the admin form (or a bulk row's form). Returns "" when it cannot be derived.
export function deriveSourceCode(form = {}) {
  const prefix = boardPrefix(form.board);
  const letter = sessionLetter(form.session);
  const paper = String(form.paper ?? "").replace(/^paper_/, "").trim();
  const year = Number(form.year);
  const number = Number(form.questionNumber ?? form.question_number);

  if (!prefix || !letter || !paper) return "";
  if (!Number.isInteger(year) || year < 1990 || year > 2100) return "";
  if (!Number.isInteger(number) || number < 1) return "";

  const yy = String(year % 100).padStart(2, "0");
  const variant = String(form.variant ?? "")
    .trim()
    .replace(/^v(?:ariant)?\s*/i, "");
  const sub = compactSubLabel(form.subLabel ?? form.sub_label);

  return `${prefix}_${letter}${yy}_${paper}${variant}_q${number}${sub ? `_${sub}` : ""}`;
}

// The parts the code needs, for the hint under the field.
export function missingSourceCodeParts(form = {}) {
  const missing = [];
  if (!boardPrefix(form.board)) missing.push("board");
  if (!sessionLetter(form.session)) missing.push("session");
  if (!String(form.paper ?? "").trim()) missing.push("paper");
  const year = Number(form.year);
  if (!Number.isInteger(year) || year < 1990 || year > 2100) missing.push("year");
  const number = Number(form.questionNumber ?? form.question_number);
  if (!Number.isInteger(number) || number < 1) missing.push("question number");
  return missing;
}
