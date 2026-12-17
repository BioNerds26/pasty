// src/lib/scoreThresholds.js
//
// The band table a paper prints instead of a proportional rule: "6 correct = 5 marks, 4 or 5 = 4,
// 3 = 3, 2 = 2, 1 = 1". A row that prints one declares it in its own options; a row that does not
// keeps the scoring it has always had.
//
// The shape is the one matching rows already use, so the engine has one idea of a band table:
//   [{ "min": 6, "marks": 5 }, { "min": 4, "marks": 4 }, ...]
// meaning "at least min correct earns marks". Order does not matter, duplicates do: two bands for
// the same count would be two different answers to the same question.

export function normalizeThresholds(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((t) => ({ min: Number(t?.min), marks: Number(t?.marks) }))
    .filter((t) => Number.isInteger(t.min) && t.min >= 1 && Number.isFinite(t.marks) && t.marks >= 0)
    .sort((a, b) => b.min - a.min);
}

// The marks a count earns: the highest band it reaches, or 0 below the lowest band.
export function thresholdMarks(thresholds, correct) {
  const bands = normalizeThresholds(thresholds);
  const count = Number(correct);
  if (!bands.length || !Number.isFinite(count)) return 0;
  const band = bands.find((b) => count >= b.min);
  return band ? band.marks : 0;
}

// What is wrong with a band table, or "" when nothing is. `markedCells` is how many cells carry a
// mark in this table, so a band that asks for more right cells than the table has is refused.
export function thresholdProblem(raw, { maxMarks = 0, markedCells = 0 } = {}) {
  if (raw === undefined || raw === null) return "";
  if (!Array.isArray(raw) || !raw.length) {
    return "thresholds must be a list of bands, e.g. [{ \"min\": 6, \"marks\": 5 }, { \"min\": 4, \"marks\": 4 }].";
  }
  const seen = new Set();
  for (let i = 0; i < raw.length; i += 1) {
    const min = Number(raw[i]?.min);
    const marks = Number(raw[i]?.marks);
    if (!Number.isInteger(min) || min < 1) {
      return `Band ${i + 1} needs "min": a whole number of correct cells, 1 or more.`;
    }
    if (!Number.isFinite(marks) || marks < 0) {
      return `Band ${i + 1} needs "marks": a number, 0 or more.`;
    }
    if (seen.has(min)) return `Two bands both start at ${min} correct cells. Each count can have one band.`;
    seen.add(min);
  }
  const bands = normalizeThresholds(raw);
  const top = bands[0];
  if (maxMarks > 0 && top.marks !== maxMarks) {
    return `The top band pays ${top.marks} marks but max marks is ${maxMarks}, so a student could never reach full marks.`;
  }
  if (markedCells > 0 && top.min > markedCells) {
    return `The top band needs ${top.min} correct cells but the table only has ${markedCells} cells that carry a mark.`;
  }
  return "";
}
