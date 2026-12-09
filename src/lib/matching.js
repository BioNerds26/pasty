export function normalizePairs(rawPairs, leftLen, rightLen) {
  if (!Array.isArray(rawPairs)) return [];
  const seen = new Set();
  const out = [];
  for (const p of rawPairs) {
    if (!Array.isArray(p) || p.length < 2) continue;
    const l = Number(p[0]);
    const r = Number(p[1]);
    if (
      !Number.isInteger(l) ||
      !Number.isInteger(r) ||
      l < 0 ||
      l >= leftLen ||
      r < 0 ||
      r >= rightLen
    ) {
      continue;
    }
    const key = `${l}:${r}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([l, r]);
  }
  return out.sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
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
    ? parsed.left.map((x) => String(x ?? "").trim()).filter(Boolean)
    : [];
  const right = Array.isArray(parsed?.right)
    ? parsed.right.map((x) => String(x ?? "").trim()).filter(Boolean)
    : [];

  const leftHeader =
    typeof parsed?.leftHeader === "string" && parsed.leftHeader.trim()
      ? parsed.leftHeader.trim()
      : "Left";
  const rightHeader =
    typeof parsed?.rightHeader === "string" && parsed.rightHeader.trim()
      ? parsed.rightHeader.trim()
      : "Right";

  const oneLinePerLeft = parsed?.oneLinePerLeft !== false;
  const oneLinePerRight = parsed?.oneLinePerRight !== false;
  const scoringMode = parsed?.scoringMode === "per_link" ? "per_link" : "net_links";
  const maxLinks =
    typeof parsed?.maxLinks === "number" && parsed.maxLinks > 0 ? parsed.maxLinks : null;

  const correctPairs = normalizePairs(parsed?.correctPairs, left.length, right.length);

  return {
    leftHeader,
    rightHeader,
    left,
    right,
    oneLinePerLeft,
    oneLinePerRight,
    scoringMode,
    maxLinks,
    correctPairs,
  };
}

export function hasAnyLink(pairs) {
  return Array.isArray(pairs) && pairs.length > 0;
}

export function gradeMatching(question, rawPairs = []) {
  const { left, right, scoringMode, correctPairs } = normalizeMatchingOptions(question?.options);
  const userPairs = normalizePairs(rawPairs, left.length, right.length);
  const maxMarks = Number(question?.max_marks) || 1;

  const targetKeys = new Set(correctPairs.map(([l, r]) => `${l}:${r}`));
  const totalTargets = targetKeys.size;

  let truePositives = 0;
  let falsePositives = 0;

  for (const [l, r] of userPairs) {
    if (targetKeys.has(`${l}:${r}`)) truePositives += 1;
    else falsePositives += 1;
  }

  const netCorrect =
    scoringMode === "per_link"
      ? truePositives
      : Math.max(0, truePositives - falsePositives);

  const score =
    totalTargets > 0
      ? Math.min(maxMarks, Math.round((netCorrect / totalTargets) * maxMarks))
      : 0;

  const isFullyCorrect =
    totalTargets > 0 && truePositives === totalTargets && falsePositives === 0;

  return {
    score,
    maxMarks,
    isCorrect: isFullyCorrect,
    scoringMode,
    truePositives,
    falsePositives,
    missedCount: Math.max(0, totalTargets - truePositives),
  };
}