// src/lib/revealScheme.js
//
// The mark scheme a student can read before answering, for every format that has one.
//
// A written question has always had a Reveal Mark Scheme button, and the four table formats got one
// when tableMarkScheme.js was written. Both arrived at the same place from different directions: the
// written panel is the self-mark checklist inside the answer block, and the tables' panel only
// appeared once the table had been checked. So a student who wanted to read the scheme first and
// answer by eye could do it on a written question and could not do it on a complete table.
//
// This module answers one question for every format: is there a scheme here, and what does it say.
// The button's presence and the panel's contents come from the same call, so a format cannot show a
// button that opens an empty panel, and a row with no answers cannot show a button at all.
//
// What it does not build, on purpose:
//   - written: its panel is the tick-list the student marks themselves with, and it already shows
//     before the answer is written (QuestionCard renders it on Reveal). A second panel here would be
//     the same scheme twice.
//   - mcq: the scheme is one letter, and the student meets it the moment they choose. There is
//     nothing to open first, so there is no button and no pre-answer answer line.
//   - mcq_table: the same, while the row is unanswered. It is one choice among four rows, so the
//     student finds out when they pick, exactly as on a single choice. Once they have picked, the
//     panel it has always shown after checking is still built here.
//
// Pure on purpose (no React, no Supabase), so every format can be checked without a browser.
import { normalizeComparisonOptions } from "./comparisonPairs.js";
import { normalizeDistinctAnswersOptions } from "./distinctAnswers.js";
import { normalizeLabelDiagramOptions } from "./labelDiagram.js";
import { normalizeNumericOptions } from "./numericAnswer.js";
import { tableMarkScheme } from "./tableMarkScheme.js";

// "State two other components of a balanced diet", in any order: the marks are for naming items, so
// the panel is the list of items the marking accepts.
function distinctAnswersScheme(question) {
  const { items, slots } = normalizeDistinctAnswersOptions(question?.options);
  const accepted = items.map((item) => item.displayAnswer || item.accepted[0]).filter(Boolean);
  if (!accepted.length) return null;
  const count = slots ?? (Number(question?.max_marks) || 1);
  return {
    format: "distinct_answers",
    lines: [{ label: `Any ${count}, in any order`, accepted }],
  };
}

// A number with its unit. The written answer the marking accepts is what the student reads; the
// other accepted spellings are only useful to the marker, so they are kept out of the panel.
function numericScheme(question) {
  const { value, unit, displayAnswer } = normalizeNumericOptions(question?.options);
  const answer = displayAnswer || [value, unit].filter((part) => part !== null && part !== "").join(" ");
  if (!answer) return null;
  return { format: "numeric", lines: [{ label: "Answer", accepted: [answer] }] };
}

function labelDiagramScheme(question) {
  const { labels } = normalizeLabelDiagramOptions(question?.options);
  const lines = labels
    .map((label) => ({
      label: `Label ${label.letter}`,
      accepted: (label.accepted.length ? label.accepted : [label.displayAnswer]).filter(Boolean),
    }))
    .filter((line) => line.accepted.length > 0);
  return lines.length ? { format: "label_diagram", lines } : null;
}

// One line per group of comparisons, because a group is what carries the cap: "similarities (up to
// 3)" is a different instruction from a flat list of eight statements.
function comparisonScheme(question) {
  const { groups, leftLabel, rightLabel } = normalizeComparisonOptions(question?.options);
  const lines = [];
  for (const group of groups) {
    const accepted = group.items.map((item) => item.displayAnswer).filter(Boolean);
    if (!accepted.length) continue;
    const name = group.label || group.id.charAt(0).toUpperCase() + group.id.slice(1);
    const named =
      group.mode === "pair" && leftLabel && rightLabel ? `${name} (${leftLabel} / ${rightLabel})` : name;
    lines.push({ label: named, accepted });
  }
  return lines.length ? { format: "comparison", lines } : null;
}

const BUILDERS = {
  distinct_answers: distinctAnswersScheme,
  label_diagram: labelDiagramScheme,
  numeric: numericScheme,
  comparison: comparisonScheme,
};

// Formats whose answer arrives with one choice, so a reveal before answering would only tell the
// student what a click tells them a second later.
const NO_REVEAL_BEFORE_ANSWER = new Set(["mcq", "mcq_table"]);

// The panel for this row, or null when it has nothing to show. The table formats are built by
// tableMarkScheme.js, which reads the same options their graders read; the rest are built here.
// `answered` false is the state before the student submits: the wording must not describe an answer
// they have not given yet, and the two choice formats get no panel at all.
export function revealScheme(question, { answered = true } = {}) {
  if (!answered && NO_REVEAL_BEFORE_ANSWER.has(question?.format)) return null;
  const table = tableMarkScheme(question, { answered });
  if (table) return table;
  const build = BUILDERS[question?.format];
  if (!build) return null;
  try {
    return build(question);
  } catch {
    // A row whose options are malformed shows no button rather than a wrong panel.
    return null;
  }
}
