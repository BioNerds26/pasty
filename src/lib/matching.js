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

export function hasAnyLink(selection) {
  return normalizePairs(selection).length > 0;
}

export const hasAnyMatch = hasAnyLink;

export function gradeMatching(question, rawSelection = []) {
  const { left, right, correctPairs } = normalizeMatchingOptions(question?.options);
  const maxMarks = Number(question?.max_marks) || 1;
  const totalExpected = correctPairs.length;

  const targetSet = new Set(correctPairs.map(([l, r]) => `${l}:${r}`));
  const pickedPairs = normalizePairs(rawSelection, left.length, right.length);

  let truePositives = 0;
  let falsePositives = 0;

  for (const [lIdx, rIdx] of pickedPairs) {
    if (targetSet.has(`${lIdx}:${rIdx}`)) {
      truePositives += 1;
    } else {
      falsePositives += 1;
    }
  }

  const netCorrect = Math.max(0, truePositives - falsePositives);
  const score =
    totalExpected > 0
      ? Math.min(maxMarks, Math.round((netCorrect / totalExpected) * maxMarks))
      : 0;

  return {
    score,
    maxMarks,
    isCorrect:
      totalExpected > 0 &&
      truePositives === totalExpected &&
      falsePositives === 0,
    truePositives,
    falsePositives,
    missedCount: Math.max(0, totalExpected - truePositives),
  };
}

export const scoreMatching = gradeMatching;
