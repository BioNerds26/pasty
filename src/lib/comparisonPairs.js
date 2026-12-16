// src/lib/comparisonPairs.js
//
// "comparison": the answer is a set of comparisons between two named things, and the
// mark scheme awards one mark per valid comparison (or per valid one-sided statement,
// for "similarities"). Naming the same comparison twice never earns twice.
//
// Reference case: 0610/41 May/June 2024 question 1(c), 4 marks, mark scheme p.5:
// "total of four from: similarities to max 3 ... differences to max 3 ...", where each
// difference is an explicit pair ("fish have a single circulatory system and amphibians
// have a (incomplete) double circulatory system").
//
// options:
// {
//   "leftLabel": "fish",
//   "rightLabel": "amphibian",
//   "groups": [
//     { "id": "similarities", "label": "Similarities", "mode": "single", "cap": 3, "rows": 2,
//       "items": [
//         { "id": "heart", "accepted": ["both have a heart", "both have a heart with one ventricle"],
//           "displayAnswer": "both have a heart" }
//       ] },
//     { "id": "differences", "label": "Differences", "mode": "pair", "cap": 3, "rows": 2,
//       "items": [
//         { "id": "circuit",
//           "left": ["single circulatory system", "blood flows through the heart once"],
//           "right": ["double circulatory system", "blood flows through the heart twice"],
//           "displayAnswer": "fish: single circulation, amphibian: double circulation" }
//       ] }
//   ],
//   "marksPerItem": 1
// }
//
// answers: { "similarities": ["...", "..."], "differences": [{ "left": "", "right": "" }] }

import { findAcceptedItems } from "./answerText.js";

export function normalizeComparisonOptions(rawOptions) {
  let parsed = rawOptions;
  if (typeof rawOptions === "string") {
    try {
      parsed = JSON.parse(rawOptions);
    } catch {
      parsed = {};
    }
  }

  const list = (v) =>
    Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : [];

  const groups = Array.isArray(parsed?.groups)
    ? parsed.groups
        .map((g, gi) => {
          const mode = g?.mode === "pair" ? "pair" : "single";
          const items = Array.isArray(g?.items)
            ? g.items
                .map((it, i) => {
                  const base = {
                    id: String(it?.id ?? `${g?.id ?? gi}_item_${i}`),
                    displayAnswer: String(it?.displayAnswer ?? "").trim(),
                  };
                  if (mode === "pair") {
                    const left = list(it?.left);
                    const right = list(it?.right);
                    return { ...base, left, right, displayAnswer: base.displayAnswer || left[0] || "" };
                  }
                  const accepted = list(it?.accepted).length
                    ? list(it?.accepted)
                    : list(it?.answer);
                  return { ...base, accepted, displayAnswer: base.displayAnswer || accepted[0] || "" };
                })
                .filter((it) => (mode === "pair" ? it.left.length && it.right.length : it.accepted.length))
            : [];
          const rowsRaw = Number(g?.rows);
          const rows =
            Number.isFinite(rowsRaw) && rowsRaw > 0
              ? Math.floor(rowsRaw)
              : Math.max(1, Math.min(items.length || 2, 6));
          const capRaw = Number(g?.cap);
          return {
            id: String(g?.id ?? `group_${gi}`),
            label: String(g?.label ?? "").trim(),
            mode,
            rows,
            cap: Number.isFinite(capRaw) && capRaw > 0 ? Math.floor(capRaw) : items.length,
            items,
          };
        })
        .filter((g) => g.items.length > 0)
    : [];

  return {
    groups,
    leftLabel: String(parsed?.leftLabel ?? "").trim(),
    rightLabel: String(parsed?.rightLabel ?? "").trim(),
    marksPerItem: Number(parsed?.marksPerItem) > 0 ? Number(parsed.marksPerItem) : 1,
  };
}

export function hasAnyComparisonEntry(answers) {
  if (!answers || typeof answers !== "object") return false;
  return Object.values(answers).some((value) => {
    if (Array.isArray(value)) {
      return value.some((row) =>
        typeof row === "object" && row !== null
          ? String(row.left ?? "").trim() || String(row.right ?? "").trim()
          : String(row ?? "").trim()
      );
    }
    return String(value ?? "").trim().length > 0;
  });
}

export function gradeComparison(question, rawAnswers = {}) {
  const { groups, marksPerItem } = normalizeComparisonOptions(question?.options);
  const maxMarks = Number(question?.max_marks) || 1;
  const answers = rawAnswers && typeof rawAnswers === "object" ? rawAnswers : {};

  const credited = [];
  const duplicates = [];
  const groupResults = [];
  let total = 0;

  for (const group of groups) {
    const rowsIn = Array.isArray(answers[group.id]) ? answers[group.id] : [];
    const creditedHere = [];
    const rowResults = [];

    for (let r = 0; r < group.rows; r += 1) {
      const row = rowsIn[r];
      if (group.mode === "pair") {
        const leftText = String(row?.left ?? "");
        const rightText = String(row?.right ?? "");
        const leftHits = findAcceptedItems(
          leftText,
          group.items.map((it) => ({ id: it.id, accepted: it.left }))
        );
        const rightHits = findAcceptedItems(
          rightText,
          group.items.map((it) => ({ id: it.id, accepted: it.right }))
        );
        const matched = leftHits.find((l) => rightHits.some((rr) => rr.id === l.id)) ?? null;
        const already = matched && creditedHere.includes(matched.id);
        if (matched && !already) creditedHere.push(matched.id);
        if (matched && already && !duplicates.some((d) => d.id === matched.id)) {
          duplicates.push({ id: matched.id, display: matched.displayAnswer });
        }
        rowResults.push({
          row: r,
          left: leftText,
          right: rightText,
          creditedId: matched && !already ? matched.id : null,
          expected: matched?.displayAnswer ?? "",
        });
      } else {
        const text = String(row ?? "");
        const hits = findAcceptedItems(text, group.items);
        let first = null;
        for (const hit of hits) {
          if (!creditedHere.includes(hit.id)) {
            first = hit;
            break;
          }
          if (!duplicates.some((d) => d.id === hit.id)) {
            duplicates.push({ id: hit.id, display: hit.displayAnswer });
          }
        }
        if (first) creditedHere.push(first.id);
        rowResults.push({
          row: r,
          text,
          creditedId: first ? first.id : null,
          expected: first?.displayAnswer ?? "",
        });
      }
    }

    const groupScore = Math.min(group.cap, creditedHere.length * marksPerItem);
    total += groupScore;
    for (const id of creditedHere) {
      const item = group.items.find((it) => it.id === id);
      credited.push({
        group: group.id,
        id,
        display: item?.displayAnswer ?? "",
      });
    }

    groupResults.push({
      id: group.id,
      label: group.label,
      mode: group.mode,
      score: groupScore,
      cap: group.cap,
      credited: creditedHere,
      rows: rowResults,
    });
  }

  const score = Math.min(maxMarks, total);

  return {
    score,
    maxMarks,
    isCorrect: maxMarks > 0 && score === maxMarks,
    credited,
    duplicates,
    groupResults,
  };
}
