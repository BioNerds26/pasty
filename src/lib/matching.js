function buildHybridCorrectMap(entries) {
  const obj = {};
  for (const [lIdx, rIdx] of entries) {
    obj[String(lIdx)] = rIdx;
  }

  Object.defineProperties(obj, {
    get: {
      value(k) {
        return Object.prototype.hasOwnProperty.call(this, String(k))
          ? this[String(k)]
          : undefined;
      },
    },
    has: {
      value(k) {
        return Object.prototype.hasOwnProperty.call(this, String(k));
      },
    },
    size: {
      get() {
        return Object.keys(this).length;
      },
    },
    [Symbol.iterator]: {
      *value() {
        for (const k of Object.keys(this)) {
          yield [Number(k), this[k]];
        }
      },
    },
  });

  return obj;
}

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

  const leftHeader =
    typeof parsed?.leftHeader === "string" ? parsed.leftHeader.trim() : "";
  const rightHeader =
    typeof parsed?.rightHeader === "string" ? parsed.rightHeader.trim() : "";

  const validEntries = [];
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
          validEntries.push([idx, rIdx]);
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
          validEntries.push([lIdx, rIdx]);
        }
      }
    });
  } else if (rawCorrect && typeof rawCorrect === "object") {
    const iterable =
      rawCorrect instanceof Map
        ? Array.from(rawCorrect.entries())
        : Object.entries(rawCorrect);

    for (const [k, v] of iterable) {
      if (v === "" || v == null) continue;
      const lIdx = Number(k);
      const rIdx = Number(v);
      if (
        Number.isInteger(lIdx) &&
        lIdx >= 0 &&
        lIdx < left.length &&
        Number.isInteger(rIdx) &&
        rIdx >= 0 &&
        rIdx < right.length
      ) {
        validEntries.push([lIdx, rIdx]);
      }
    }
  }

  return {
    leftHeader,
    rightHeader,
    left,
    right,
    correct: buildHybridCorrectMap(validEntries),
  };
}

export function normalizePairs(selection) {
  if (!selection) return [];
  const pairs = [];

  if (Array.isArray(selection)) {
    for (const item of selection) {
      if (Array.isArray(item) && item.length >= 2) {
        const lIdx = Number(item[0]);
        const rIdx = Number(item[1]);
        if (Number.isInteger(lIdx) && Number.isInteger(rIdx)) {
          pairs.push([lIdx, rIdx]);
        }
      } else if (item && typeof item === "object") {
        const lIdx = Number(item.left ?? item.from);
        const rIdx = Number(item.right ?? item.to);
        if (Number.isInteger(lIdx) && Number.isInteger(rIdx)) {
          pairs.push([lIdx, rIdx]);
        }
      }
    }
    return pairs;
  }

  if (typeof selection === "object") {
    const entries =
      selection instanceof Map
        ? Array.from(selection.entries())
        : Object.entries(selection);

    for (const [k, v] of entries) {
      if (v === "" || v == null) continue;
      const lIdx = Number(k);
      if (!Number.isInteger(lIdx)) continue;
      if (Array.isArray(v)) {
        for (const sub of v) {
          const rIdx = Number(sub);
          if (Number.isInteger(rIdx)) pairs.push([lIdx, rIdx]);
        }
      } else {
        const rIdx = Number(v);
        if (Number.isInteger(rIdx)) pairs.push([lIdx, rIdx]);
      }
    }
  }

  return pairs;
}

export function hasAnyMatch(selection) {
  return normalizePairs(selection).length > 0;
}

export const hasAnyLink = hasAnyMatch;

export function gradeMatching(question, rawSelection = {}) {
  const { correct } = normalizeMatchingOptions(question?.options);
  const maxMarks = Number(question?.max_marks) || 1;
  const expectedKeys = Object.keys(correct);
  const totalExpected = expectedKeys.length;

  const pickedPairs = normalizePairs(rawSelection);
  const seen = new Set();
  let truePositives = 0;
  let falsePositives = 0;

  for (const [lIdx, rIdx] of pickedPairs) {
    const pairKey = `${lIdx}->${rIdx}`;
    if (seen.has(pairKey)) continue;
    seen.add(pairKey);

    if (correct.has(lIdx) && correct[String(lIdx)] === rIdx) {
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
