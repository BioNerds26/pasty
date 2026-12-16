// src/lib/answerText.js
//
// Shared text matching for the no-AI answer formats added in December 2026
// (distinct_answers and comparison). One copy so both grade spelling the same way,
// and so the tolerance matches complete_table / label_diagram.
//
// Cambridge 0610 mark schemes say spelling does not have to be correct as long as
// the syllabus term stays unambiguous (generic marking principle 3 in the published
// mark schemes), so a single-letter typo in a long word is still accepted here.

import { isCellAnswerCorrect } from "./completeTable.js";

export function normalizeText(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// "bird" also matches "birds", "birds" also matches "bird". The mark scheme lists
// whichever form it lists, and students write the other one.
function variantsOf(term) {
  const t = normalizeText(term).replace(/^the\s+/, "");
  if (!t) return [];
  const out = new Set([t]);
  if (t.endsWith("s") && t.length >= 4) out.add(t.slice(0, -1));
  else if (t.length >= 3) out.add(`${t}s`);
  return Array.from(out);
}

function termRegex(term) {
  const body = escapeRegExp(term).replace(/\s+/g, "\\s+");
  return new RegExp(`(^|[^a-z0-9])${body}([^a-z0-9]|$)`, "i");
}

// Is this term somewhere in the text, as a whole word?
export function containsTerm(text, term) {
  const t = normalizeText(text);
  if (!t) return false;
  return variantsOf(term).some((v) => termRegex(v).test(t));
}

// Every item whose accepted list appears in the text, in the order it appears.
// `whole: true` matches the whole box instead of searching inside it (for one-word
// boxes where a substring hit would be too loose).
export function findAcceptedItems(text, items, { whole = false } = {}) {
  const t = normalizeText(text);
  if (!t) return [];
  const hits = [];
  for (const item of items) {
    const accepted = Array.isArray(item.accepted) ? item.accepted : [];
    if (!accepted.length) continue;
    if (whole) {
      const ok = accepted.some((a) =>
        isCellAnswerCorrect({ kind: "short", accepted: [a] }, t)
      );
      if (ok) hits.push({ item, at: 0 });
      continue;
    }
    let at = -1;
    for (const a of accepted) {
      for (const v of variantsOf(a)) {
        const idx = t.indexOf(v);
        if (idx >= 0 && (at < 0 || idx < at)) at = idx;
      }
    }
    if (at >= 0) hits.push({ item, at });
  }
  hits.sort((a, b) => a.at - b.at);
  return hits.map((h) => h.item);
}
