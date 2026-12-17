export function normalizeMatchingOptions(rawOptions) {
  let parsed = rawOptions;
  if (typeof rawOptions === "string") {
    try {
      parsed = JSON.parse(rawOptions);
    } catch {
      parsed = {};
    }
  }

  const left = Array.isArray(parsed?.left)
    ? parsed.left.map((item) => String(item ?? "").trim())
    : [];

  const right = Array.isArray(parsed?.right)
    ? parsed.right.map((item) => String(item ?? "").trim())
    : [];

  // Optional per-item group labels, same length as the column. Items sharing a
  // label are drawn under one heading, which is what keeps a list such as
  // "enzymes" and "molecules" from being read as one undifferentiated set.
  const normalizeGroups = (raw, count) => {
    if (!Array.isArray(raw)) return Array(count).fill("");
    return Array.from({ length: count }, (_, i) => String(raw[i] ?? "").trim());
  };

  const leftGroup = normalizeGroups(parsed?.leftGroup, left.length);
  const rightGroup = normalizeGroups(parsed?.rightGroup, right.length);

  const leftHeader =
    typeof parsed?.leftHeader === "string" ? parsed.leftHeader.trim() : "";
  const rightHeader =
    typeof parsed?.rightHeader === "string" ? parsed.rightHeader.trim() : "";

  const oneLinePerLeft =
    parsed?.oneLinePerLeft === undefined ? true : Boolean(parsed.oneLinePerLeft);
  const oneLinePerRight = Boolean(parsed?.oneLinePerRight);

  const pairMap = new Map();
  const rawCorrect = parsed?.correct ?? parsed?.matches ?? parsed?.pairs;

  if (Array.isArray(rawCorrect)) {
    rawCorrect.forEach((item, idx) => {
      if (typeof item === "number" || typeof item === "string") {
        const rIdx = Number(item);
        if (
          idx >= 0 &&
          idx < left.length &&
          Number.isInteger(rIdx) &&
          rIdx >= 0 &&
          rIdx < right.length
        ) {
          pairMap.set(`${idx}:${rIdx}`, [idx, rIdx]);
        }
      } else if (item && typeof item === "object") {
        const lIdx = Number(item.left ?? item.from ?? item[0]);
        const rIdx = Number(item.right ?? item.to ?? item[1]);
        if (
          Number.isInteger(lIdx) &&
          lIdx >= 0 &&
          lIdx < left.length &&
          Number.isInteger(rIdx) &&
          rIdx >= 0 &&
          rIdx < right.length
        ) {
          pairMap.set(`${lIdx}:${rIdx}`, [lIdx, rIdx]);
        }
      }
    });
  } else if (rawCorrect && typeof rawCorrect === "object") {
    const entries =
      rawCorrect instanceof Map
        ? Array.from(rawCorrect.entries())
        : Object.entries(rawCorrect);

    for (const [k, v] of entries) {
      if (v === "" || v == null) continue;
      const lIdx = Number(k);
      if (!Number.isInteger(lIdx) || lIdx < 0 || lIdx >= left.length) continue;

      if (Array.isArray(v)) {
        for (const sub of v) {
          const rIdx = Number(sub);
          if (Number.isInteger(rIdx) && rIdx >= 0 && rIdx < right.length) {
            pairMap.set(`${lIdx}:${rIdx}`, [lIdx, rIdx]);
          }
        }
      } else {
        const rIdx = Number(v);
        if (Number.isInteger(rIdx) && rIdx >= 0 && rIdx < right.length) {
          pairMap.set(`${lIdx}:${rIdx}`, [lIdx, rIdx]);
        }
      }
    }
  }

  const correctPairs = Array.from(pairMap.values()).sort(
    (a, b) => a[0] - b[0] || a[1] - b[1]
  );

  // Plain object for admin.js (Object.entries(parsedMatching.correct))
  const correct = {};
  for (const [lIdx, rIdx] of correctPairs) {
    correct[String(lIdx)] = rIdx;
  }

  const thresholds = Array.isArray(parsed?.thresholds)
    ? parsed.thresholds
        .map((t) => ({ min: Number(t?.min), marks: Number(t?.marks) }))
        .filter((t) => Number.isInteger(t.min) && t.min >= 0 && Number.isFinite(t.marks) && t.marks >= 0)
        .sort((a, b) => b.min - a.min)
    : [];

  const maxLinks =
    typeof parsed?.maxLinks === "number" && parsed.maxLinks > 0
      ? parsed.maxLinks
      : correctPairs.length > 0
        ? correctPairs.length
        : null;

  return {
    leftHeader,
    rightHeader,
    leftGroup,
    rightGroup,
    left,
    right,
    oneLinePerLeft,
    oneLinePerRight,
    maxLinks,
    correctPairs,
    correct,
  };
}

export function normalizePairs(rawSelection, leftLen = Infinity, rightLen = Infinity) {
  if (!rawSelection) return [];
  const rawList = [];

  if (Array.isArray(rawSelection)) {
    for (const item of rawSelection) {
      if (Array.isArray(item) && item.length >= 2) {
        rawList.push([Number(item[0]), Number(item[1])]);
      } else if (item && typeof item === "object") {
        rawList.push([
          Number(item.left ?? item.from),
          Number(item.right ?? item.to),
        ]);
      }
    }
  } else if (typeof rawSelection === "object") {
    const entries =
      rawSelection instanceof Map
        ? Array.from(rawSelection.entries())
        : Object.entries(rawSelection);

    for (const [k, v] of entries) {
      if (v === "" || v == null) continue;
      const lIdx = Number(k);
      if (!Number.isInteger(lIdx)) continue;
      if (Array.isArray(v)) {
        for (const sub of v) {
          rawList.push([lIdx, Number(sub)]);
        }
      } else {
        rawList.push([lIdx, Number(v)]);
      }
    }
  }

  const seen = new Set();
  const clean = [];
  for (const [l, r] of rawList) {
    if (
      !Number.isInteger(l) ||
      !Number.isInteger(r) ||
      l < 0 ||
      r < 0 ||
      l >= leftLen ||
      r >= rightLen
    ) {
      continue;
    }
    const key = `${l}:${r}`;
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push([l, r]);
  }

  return clean;
}

// How many links a left box may take. Most papers draw one line from a box; some draw three from a single
// box ("the boxes on the left show parts of a plant cell"), and the component could not draw those at all.
// The allowance comes from the scheme, box by box, and it is the same number gradeMatching() allows, so the
// interface and the marker can never disagree about how many lines a box holds.
export function leftLinkAllowance(correctPairs, lIdx, oneLinePerLeft = true) {
  if (!oneLinePerLeft) return Infinity;
  let drawn = 0;
  for (const [l] of correctPairs ?? []) if (l === lIdx) drawn += 1;
  return Math.max(1, drawn);
}

// The pair list after the student links lIdx to rIdx, or unlinks it when that link is already there.
// A box already holding its allowance gives up its oldest link to make room for the new one, which is
// exactly what a one-link box has always done when the student taps a different option.
export function toggleLink(
  pairs,
  lIdx,
  rIdx,
  { correctPairs = [], oneLinePerLeft = true, oneLinePerRight = false } = {}
) {
  const current = Array.isArray(pairs) ? pairs : [];
  const exists = current.some(([l, r]) => l === lIdx && r === rIdx);

  let next = current.filter(([l, r]) => !(l === lIdx && r === rIdx));
  if (oneLinePerRight) next = next.filter(([l, r]) => r !== rIdx);
  if (exists) return next;

  const allowance = leftLinkAllowance(correctPairs, lIdx, oneLinePerLeft);
  const held = next.filter(([l]) => l === lIdx);
  if (Number.isFinite(allowance) && held.length >= allowance) {
    const drop = new Set(held.slice(0, held.length - allowance + 1).map(([l, r]) => `${l}:${r}`));
    next = next.filter(([l, r]) => !drop.has(`${l}:${r}`));
  }

  return [...next, [lIdx, rIdx]];
}

export function hasAnyLink(selection) {
  return normalizePairs(selection).length > 0;
}

export const hasAnyMatch = hasAnyLink;

export function gradeMatching(question, rawSelection = []) {
  const { left, right, correctPairs } = normalizeMatchingOptions(question?.options);
  const maxMarks = Number(question?.max_marks) || 1;

  // A printed ladder ("5 or 4 correct = 4; 3 = 3") is a fact about the paper, not a preference.
  const rawThresholds = question?.options?.thresholds;
  const thresholds = Array.isArray(rawThresholds)
    ? rawThresholds
        .map((t) => ({ min: Number(t?.min), marks: Number(t?.marks) }))
        .filter((t) => Number.isInteger(t.min) && t.min >= 0 && Number.isFinite(t.marks) && t.marks >= 0)
        .sort((a, b) => b.min - a.min)
    : [];

  // Marks are paid per correct LINE, which is what the papers say ("five lines, one mark each";
  // "10 correct lines = 5, 8 or 9 = 4"). The unit is not the box: a three-column question encoded
  // as two draws two lines from every box, and one box right is two marks there, not one.
  const correctPerBox = new Map();
  const targetSet = new Set(correctPairs.map(([l, r]) => `${l}:${r}`));
  for (const [l] of correctPairs) correctPerBox.set(l, (correctPerBox.get(l) ?? 0) + 1);

  const pickedPairs = normalizePairs(rawSelection, left.length, right.length);
  const pickedPerBox = new Map();
  for (const [l] of pickedPairs) pickedPerBox.set(l, (pickedPerBox.get(l) ?? 0) + 1);

  // "R if more than one line comes from a box" is the paper's own rule on the rows that print it,
  // and it is also what closes the all-lines exploit: a submission joining every box to every
  // option over-draws every box, and a box drawn beyond what the scheme draws earns nothing. A box
  // drawn within its allowance is scored line by line exactly as before.
  let truePositives = 0;
  let falsePositives = 0;
  for (const [l, r] of pickedPairs) {
    const allowed = Math.max(1, correctPerBox.get(l) ?? 1);
    const drawn = pickedPerBox.get(l) ?? 0;
    const overDrawn = drawn > allowed;
    if (targetSet.has(`${l}:${r}`) && !overDrawn) truePositives += 1;
    else if (!targetSet.has(`${l}:${r}`)) falsePositives += 1;
  }

  const credited = truePositives;
  const totalExpected = correctPairs.length;

  let score;
  if (thresholds.length > 0) {
    const rung = thresholds.find((t) => credited >= t.min);
    score = Math.min(maxMarks, rung ? rung.marks : 0);
  } else {
    score =
      totalExpected > 0
        ? Math.min(maxMarks, Math.floor((credited / totalExpected) * maxMarks))
        : 0;
  }

  return {
    score,
    maxMarks,
    isCorrect: totalExpected > 0 && credited === totalExpected && falsePositives === 0,
    credited,
    truePositives,
    falsePositives,
    missedCount: Math.max(0, totalExpected - credited),
    ladder: thresholds.length > 0,
  };
}

export const scoreMatching = gradeMatching;
