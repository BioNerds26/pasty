// src/lib/distinctAnswers.js
//
// "distinct_answers": the question asks for n short named items, in any order, and
// naming the same thing twice never earns a second mark.
// Reference case: 0610/31 May/June 2026 question 1(d) "State the names of two
// vertebrate groups, other than amphibians and reptiles." Mark scheme p.8:
// "any two from: birds ; mammals ; fish" for 2 marks.
//
// Cambridge reads a "state two ..." answer as continuous prose and credits the
// first n correct responses (published generic marking principle 5, the list rule),
// so one box may hold one item or a short phrase, and a repeated item earns once.
//
// options:
// {
//   "items": [
//     { "id": "birds", "accepted": ["birds", "bird", "aves"], "displayAnswer": "birds" },
//     { "id": "mammals", "accepted": ["mammals", "mammal", "mammalia"], "displayAnswer": "mammals" },
//     { "id": "fish", "accepted": ["fish", "bony fish"], "displayAnswer": "fish" }
//   ],
//   "slots": 2,                 // how many boxes to draw; defaults to max_marks
//   "excluded": ["amphibians", "reptiles"],   // the stem rules these out: never credited
//   "proseSplit": true,         // also find two items written inside one box
//   "marksPerItem": 1,
//   "prompt": "One group in each box, any order."
// }

import { containsTerm, findAcceptedItems } from "./answerText.js";

export function normalizeDistinctAnswersOptions(rawOptions) {
  let parsed = rawOptions;
  if (typeof rawOptions === "string") {
    try {
      parsed = JSON.parse(rawOptions);
    } catch {
      parsed = {};
    }
  }

  const items = Array.isArray(parsed?.items)
    ? parsed.items
        .map((it, i) => {
          const acceptedRaw = Array.isArray(it?.accepted)
            ? it.accepted
            : it?.answer != null
              ? [it.answer]
              : [];
          const accepted = acceptedRaw.map((a) => String(a ?? "").trim()).filter(Boolean);
          return {
            id: String(it?.id ?? `item_${i}`),
            accepted,
            displayAnswer: String(it?.displayAnswer ?? accepted[0] ?? "").trim(),
          };
        })
        .filter((it) => it.accepted.length > 0)
    : [];

  const excluded = Array.isArray(parsed?.excluded)
    ? parsed.excluded.map((e) => String(e ?? "").trim()).filter(Boolean)
    : [];

  const marksPerItem =
    Number(parsed?.marksPerItem) > 0 ? Number(parsed.marksPerItem) : 1;

  const slotsRaw = Number(parsed?.slots);
  const slots = Number.isFinite(slotsRaw) && slotsRaw > 0 ? Math.floor(slotsRaw) : null;

  return {
    items,
    excluded,
    marksPerItem,
    slots,
    proseSplit: parsed?.proseSplit === undefined ? true : Boolean(parsed.proseSplit),
    prompt: parsed?.prompt ? String(parsed.prompt) : null,
  };
}

export function slotCount(question) {
  const { slots } = normalizeDistinctAnswersOptions(question?.options);
  const maxMarks = Number(question?.max_marks) || 1;
  return slots ?? maxMarks;
}

export function hasAnyDistinctEntry(answers) {
  if (!answers || typeof answers !== "object") return false;
  return Object.values(answers).some((v) => String(v ?? "").trim().length > 0);
}

export function gradeDistinctAnswers(question, rawAnswers = {}) {
  const { items, excluded, marksPerItem, proseSplit } =
    normalizeDistinctAnswersOptions(question?.options);
  const maxMarks = Number(question?.max_marks) || 1;
  const answers = rawAnswers && typeof rawAnswers === "object" ? rawAnswers : {};

  const keys = Object.keys(answers).sort((a, b) => Number(a) - Number(b));

  const credited = [];
  const seen = new Set();
  const duplicates = [];
  const excludedFound = [];
  const slotResults = {};

  for (const key of keys) {
    const text = String(answers[key] ?? "");
    const found = text.trim() ? findAcceptedItems(text, items, { whole: !proseSplit }) : [];
    const creditedHere = [];

    for (const item of found) {
      if (seen.has(item.id)) {
        if (!duplicates.some((d) => d.id === item.id)) {
          duplicates.push({ id: item.id, display: item.displayAnswer });
        }
        continue;
      }
      seen.add(item.id);
      credited.push({ id: item.id, display: item.displayAnswer, slot: key });
      creditedHere.push(item.id);
    }

    for (const term of excluded) {
      if (containsTerm(text, term) && !excludedFound.includes(term)) excludedFound.push(term);
    }

    slotResults[key] = {
      text,
      items: found.map((i) => i.id),
      credited: creditedHere,
    };
  }

  const score = Math.min(maxMarks, credited.length * marksPerItem);

  return {
    score,
    maxMarks,
    isCorrect: maxMarks > 0 && score === maxMarks,
    credited,
    duplicates,
    excludedFound,
    slotResults,
    expected: items.map((i) => i.displayAnswer),
  };
}
