export function normalizeTickTableOptions(rawOptions) {
  let parsed = rawOptions;
  if (typeof rawOptions === "string") {
    try {
      parsed = JSON.parse(rawOptions);
    } catch {
      parsed = {};
    }
  }

  const columns =
    Array.isArray(parsed?.columns) && parsed.columns.length > 0
      ? parsed.columns.map((c) => String(c ?? "").trim() || "Tick (✓)")
      : Array.isArray(parsed?.headers) && parsed.headers.length >= 2
        ? [String(parsed.headers[1]).trim() || "Tick (✓)"]
        : ["Tick (✓)"];

  const statementHeader =
    typeof parsed?.statementHeader === "string"
      ? parsed.statementHeader
      : Array.isArray(parsed?.headers) && parsed.headers[0]
        ? String(parsed.headers[0])
        : "Statement";

  const onePerRow = Boolean(parsed?.onePerRow);
  const scoringMode = parsed?.scoringMode === "per_row" ? "per_row" : "net_ticks";

  // Two optional, opt-in ways to score a table the way the paper actually does.
  // Both are absent on every row that exists today, so nothing live changes.
  //
  // tolerance: the paper's own allowance for wrong ticks before it starts deducting.
  //   score = clamp(truePositives - max(0, falsePositives - tolerance), 0, maxMarks)
  // deductWrongTicks: 0610 mark schemes state that marks are not deducted for errors or
  //   omissions (generic marking principle 3), so a 0610 row sets this to false.
  // thresholds: a mark ladder, for schemes that say "3 correct = 2 marks, 2 correct = 1 mark"
  //   (0610/31 May/June 2026 4(b)). [{ min: 3, marks: 2 }, { min: 2, marks: 1 }]
  const toleranceRaw = parsed?.tolerance;
  const tolerance =
    toleranceRaw === null || toleranceRaw === undefined || toleranceRaw === ""
      ? null
      : Math.max(0, Number(toleranceRaw) || 0);
  const deductWrongTicks = parsed?.deductWrongTicks === undefined ? true : Boolean(parsed.deductWrongTicks);
  const thresholds = Array.isArray(parsed?.thresholds)
    ? parsed.thresholds
        .map((t) => ({ min: Number(t?.min), marks: Number(t?.marks) }))
        .filter((t) => Number.isInteger(t.min) && t.min >= 0 && Number.isFinite(t.marks) && t.marks >= 0)
        .sort((a, b) => b.min - a.min)
    : null;
  const maxTicks =
    typeof parsed?.maxTicks === "number" && parsed.maxTicks > 0
      ? parsed.maxTicks
      : typeof parsed?.max_ticks === "number" && parsed.max_ticks > 0
        ? parsed.max_ticks
        : null;

  const rows = Array.isArray(parsed?.rows)
    ? parsed.rows.map((r, idx) => {
        let correctCols = [];
        if (Array.isArray(r?.correct)) {
          correctCols = r.correct
            .map(Number)
            .filter((n) => Number.isInteger(n) && n >= 0 && n < columns.length);
        } else if (r?.correct === true) {
          correctCols = [0];
        }
        return {
          id: idx,
          text: String(r?.text ?? "").trim(),
          correct: Array.from(new Set(correctCols)).sort((a, b) => a - b),
        };
      })
    : [];

  return {
    statementHeader,
    columns,
    onePerRow,
    scoringMode,
    maxTicks,
    tolerance,
    deductWrongTicks,
    thresholds: thresholds && thresholds.length ? thresholds : null,
    rows,
  };
}

export function hasAnyTick(selection) {
  if (!selection || typeof selection !== "object") return false;
  return Object.values(selection).some((cols) => Array.isArray(cols) && cols.length > 0);
}

export function countTotalTicks(selection) {
  if (!selection || typeof selection !== "object") return 0;
  return Object.values(selection).reduce(
    (sum, cols) => sum + (Array.isArray(cols) ? cols.length : 0),
    0
  );
}

// A mark ladder: the highest rung whose min the student reached, never above maxMarks.
function ladderScore(credited, thresholds, maxMarks) {
  for (const rung of thresholds) {
    if (credited >= rung.min) return Math.min(maxMarks, rung.marks);
  }
  return 0;
}

export function gradeTickTable(question, rawSelection = {}) {
  const { rows, scoringMode, tolerance, deductWrongTicks, thresholds } =
    normalizeTickTableOptions(question?.options);
  const selection = rawSelection && typeof rawSelection === "object" ? rawSelection : {};
  const maxMarks = Number(question?.max_marks) || 1;

  if (scoringMode === "per_row") {
    let correctRows = 0;
    rows.forEach((row) => {
      const picked = Array.isArray(selection[row.id])
        ? Array.from(new Set(selection[row.id])).sort((a, b) => a - b)
        : [];
      const isRowMatch =
        picked.length === row.correct.length &&
        picked.every((val, idx) => val === row.correct[idx]);
      if (isRowMatch) correctRows += 1;
    });

    const totalRows = rows.length;
    if (thresholds) {
      const ladder = ladderScore(correctRows, thresholds, maxMarks);
      return {
        score: ladder,
        maxMarks,
        isCorrect: ladder === maxMarks,
        scoringMode: "per_row",
        model: "thresholds",
        credited: correctRows,
        correctRows,
        totalRows,
        truePositives: correctRows,
        falsePositives: totalRows - correctRows,
        missedCount: totalRows - correctRows,
      };
    }
    const score =
      totalRows > 0 ? Math.min(maxMarks, Math.round((correctRows / totalRows) * maxMarks)) : 0;

    return {
      score,
      maxMarks,
      isCorrect: totalRows > 0 && correctRows === totalRows,
      scoringMode: "per_row",
      model: "legacy",
      correctRows,
      totalRows,
      truePositives: correctRows,
      falsePositives: totalRows - correctRows,
      missedCount: totalRows - correctRows,
    };
  }

  let totalTargetTicks = 0;
  let truePositives = 0;
  let falsePositives = 0;

  rows.forEach((row) => {
    const targetSet = new Set(row.correct);
    totalTargetTicks += targetSet.size;
    const picked = Array.isArray(selection[row.id]) ? Array.from(new Set(selection[row.id])) : [];
    picked.forEach((colIdx) => {
      if (targetSet.has(colIdx)) truePositives += 1;
      else falsePositives += 1;
    });
  });

  // Opt-in model: a mark per correct tick, with deduction only beyond the tolerance the
  // mark scheme states, or a stated mark ladder. Both keep the legacy maths for every row
  // that does not set them, so no published row changes how it scores. A row that sets only
  // "deductWrongTicks": false is asking for the same model, so that counts as opting in too.
  if (tolerance !== null || thresholds || deductWrongTicks === false) {
    const deducted = deductWrongTicks ? Math.max(0, falsePositives - (tolerance ?? 0)) : 0;
    const credited = Math.max(0, truePositives - deducted);
    const score = thresholds
      ? ladderScore(credited, thresholds, maxMarks)
      : Math.min(maxMarks, credited);

    return {
      score,
      maxMarks,
      isCorrect: totalTargetTicks > 0 && score === maxMarks,
      scoringMode: "net_ticks",
      model: thresholds ? "thresholds" : "tolerance",
      credited,
      deducted,
      tolerance: tolerance ?? 0,
      truePositives,
      falsePositives,
      missedCount: Math.max(0, totalTargetTicks - truePositives),
    };
  }

  const netCorrect = Math.max(0, truePositives - falsePositives);
  const score =
    totalTargetTicks > 0
      ? Math.min(maxMarks, Math.round((netCorrect / totalTargetTicks) * maxMarks))
      : 0;

  const isFullyCorrect =
    totalTargetTicks > 0 && truePositives === totalTargetTicks && falsePositives === 0;

  return {
    score,
    maxMarks,
    isCorrect: isFullyCorrect,
    scoringMode: "net_ticks",
    model: "legacy",
    truePositives,
    falsePositives,
    missedCount: Math.max(0, totalTargetTicks - truePositives),
  };
}