// src/lib/tableMarkScheme.js
//
// The mark scheme for the four table formats, read from the same options the marker reads.
//
// A written question has always had a Reveal Mark Scheme button; the tables did not, so a student
// who was told he was wrong had no way to learn what was right. This builds that panel's contents
// from the very structures gradeCompleteTable, gradeTickTable, gradeMatching and the mcq_table
// correct_option use, so the panel and the marking cannot disagree: there is one source for both.
//
// Pure on purpose (no React, no Supabase), so each format can be checked without a browser.
import { normalizeCompleteTableOptions } from "./completeTable.js";
import { normalizeTickTableOptions } from "./tickTable.js";
import { normalizeMatchingOptions } from "./matching.js";
import { parseMcqTableOptions } from "./mcqTable.js";

const NO_TICK = "no tick in any column";

// A column heading that only says where the student writes ("your answer") is accurate once they have
// written something and wrong before they have: a panel opened before the table is checked must not
// say "group 1: your answer" to a student who has answered nothing. The heading is dropped in that
// state and the row is named on its own. A real heading ("function", "name of tree") is kept, because
// it says which part of the row the line is about rather than what the student has done.
const WRITE_HERE_HEADING = /^(?:type\s+)?your\s+answers?$/i;

function completeTableScheme(question, { answered = true } = {}) {
  const { rows } = normalizeCompleteTableOptions(question?.options);
  const lines = [];
  rows.forEach((row, rIdx) => {
    // The row is named the way the table itself names it: its title, or the words already printed in
    // it ("leaf 1"), so a line in the panel can be found in the table above.
    const printed = row.cells
      .filter((cell) => cell.kind === "given" && String(cell.text ?? "").trim())
      .map((cell) => String(cell.text).trim());
    const rowName = row.title || printed.join(" · ") || `Row ${rIdx + 1}`;
    for (const cell of row.cells) {
      if (cell.kind === "given") continue;
      const accepted = (cell.accepted?.length ? cell.accepted : [cell.displayAnswer])
        .map((a) => String(a ?? "").trim())
        .filter(Boolean);
      if (!accepted.length) continue;
      const label =
        !answered && WRITE_HERE_HEADING.test(String(cell.label ?? "").trim())
          ? rowName
          : `${rowName}: ${cell.label}`;
      lines.push({ label, accepted });
    }
  });
  return lines.length ? { format: "complete_table", lines } : null;
}

function tickTableScheme(question) {
  const { rows, columns } = normalizeTickTableOptions(question?.options);
  const lines = rows
    .filter((row) => row.text)
    .map((row) => {
      // A box the paper prints already ticked is not part of the answer the student is being marked
      // on, so the reveal must not print it as one.
      const marked = row.correct.filter((col) => !(row.given ?? []).includes(col));
      return {
        label: row.text,
        accepted: marked.length
          ? marked.map((col) => columns[col] ?? `column ${col + 1}`)
          : [NO_TICK],
      };
    });
  return lines.length ? { format: "tick_table", lines } : null;
}

function matchingScheme(question) {
  const { left, right, correctPairs } = normalizeMatchingOptions(question?.options);
  const byLeft = new Map();
  for (const [lIdx, rIdx] of correctPairs) {
    if (!byLeft.has(lIdx)) byLeft.set(lIdx, []);
    byLeft.get(lIdx).push(right[rIdx] ?? "");
  }
  const lines = [...byLeft.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([lIdx, answers]) => ({
      label: left[lIdx] ?? `item ${lIdx + 1}`,
      accepted: answers.filter(Boolean),
    }))
    .filter((line) => line.accepted.length > 0);
  return lines.length ? { format: "matching", lines } : null;
}

function mcqTableScheme(question) {
  const { headers, rows } = parseMcqTableOptions(question?.options);
  const answer = rows.find((row) => row.key === question?.correct_option);
  if (!answer) return null;
  const lines = answer.cells
    .map((cell, idx) => ({
      label: headers[idx] || `Column ${idx + 1}`,
      accepted: [String(cell ?? "").trim()].filter(Boolean),
    }))
    .filter((line) => line.accepted.length > 0);
  return lines.length ? { format: "mcq_table", label: `Option ${answer.key}`, lines } : null;
}

const BUILDERS = {
  complete_table: completeTableScheme,
  tick_table: tickTableScheme,
  matching: matchingScheme,
  mcq_table: mcqTableScheme,
};

export const TABLE_SCHEME_FORMATS = Object.keys(BUILDERS);

// `answered` is the one thing the panel's wording depends on: false while the student has not
// submitted, so a heading that describes their answer is not printed over an empty answer.
export function tableMarkScheme(question, { answered = true } = {}) {
  const build = BUILDERS[question?.format];
  if (!build) return null;
  try {
    return build(question, { answered });
  } catch {
    // A row whose options are malformed shows no panel rather than a wrong one.
    return null;
  }
}
