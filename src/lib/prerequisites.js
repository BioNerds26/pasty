// src/lib/prerequisites.js
//
// A Paper 6 question sometimes cannot stand on its own. The paper prints "State two conclusions for
// the data in your graph" because the graph was drawn two parts earlier, in the same paper. In a
// whole-paper session that is fine: the graph question is right there, a few screens up. In a
// practice set built by skill it is not: a student can land on the conclusions question with the
// graph question nowhere in the session, and then the stem is pointing at something that is not on
// screen.
//
// Such a row declares it in questions.options->>'requires_row', holding the source_code of the row it
// leans on (one code, or a list of them). This file answers two questions about a set of questions:
// which rows does it lean on that are not already in the set, and what is that row called when we
// show it. Pure on purpose: no network, no React, so the rule can be tested.
//
// It never decides what a question means. A row without the field needs nothing, and a prerequisite
// that cannot be read (a row the student may not see) is simply not shown rather than guessed at.

// The source codes a question leans on, read however the row arrived: options as an object, or as
// the JSON string some rows are stored with. Blank, missing or repeated values are dropped.
export function requiredRowCodes(question) {
  let options = question?.options;
  if (typeof options === "string") {
    try {
      options = JSON.parse(options);
    } catch {
      return [];
    }
  }
  if (!options || typeof options !== "object" || Array.isArray(options)) return [];
  const raw = options.requires_row;
  const list = Array.isArray(raw) ? raw : [raw];
  const out = [];
  for (const value of list) {
    const code = typeof value === "string" ? value.trim() : "";
    if (code && !out.includes(code)) out.push(code);
  }
  return out;
}

// The source codes this set of questions leans on that the set does not already contain, in the
// order they are first needed. A prerequisite already in the session is on screen, so it is not
// asked for: a whole past paper, which holds every row of the paper, needs nothing extra.
export function missingPrerequisites(questions = []) {
  const present = new Set(
    (questions ?? [])
      .map((question) => String(question?.source_code ?? "").trim())
      .filter(Boolean)
  );
  const missing = [];
  for (const question of questions ?? []) {
    for (const code of requiredRowCodes(question)) {
      if (present.has(code) || missing.includes(code)) continue;
      missing.push(code);
    }
  }
  return missing;
}

// How the prerequisite is named to the student: the paper's own reference, "2(a)(i)", built from
// the row's question number and sub label. Falls back to the source code so a row is never nameless.
export function prerequisiteLabel(row) {
  if (!row) return "";
  const number = row.question_number;
  const sub = String(row.sub_label ?? "").trim();
  if (number === null || number === undefined || number === "") {
    return String(row.source_code ?? "").trim();
  }
  return `Q${number}${sub}`;
}

// The prerequisite rows, keyed by source_code, out of whatever the database returned.
export function prerequisitesByCode(rows = []) {
  const byCode = {};
  for (const row of rows ?? []) {
    const code = String(row?.source_code ?? "").trim();
    if (code) byCode[code] = row;
  }
  return byCode;
}

// What the question screen needs: the row to show against each question that leans on one, keyed by
// the leaning question's own source_code. A question with several declared prerequisites shows the
// first one that could be read; a question whose prerequisite was not returned (a row this student
// may not see) gets nothing and simply keeps its own stem.
export function prerequisiteRowsFor(questions = [], rows = []) {
  const byCode = prerequisitesByCode(rows);
  const forQuestion = {};
  for (const question of questions ?? []) {
    const own = String(question?.source_code ?? "").trim();
    if (!own) continue;
    for (const code of requiredRowCodes(question)) {
      if (byCode[code]) {
        forQuestion[own] = byCode[code];
        break;
      }
    }
  }
  return forQuestion;
}
