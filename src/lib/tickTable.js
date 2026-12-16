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
  const scoringMode =
    parsed?.scoringMode === "per_row" || parsed?.scoringMode === "per_column"
      ? parsed.scoringMode
      : "net_ticks";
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

  return { statementHeader, columns, onePerRow, scoringMode, maxTicks, rows };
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

export function gradeTickTable(question, rawSelection = {}) {
  const { columns, rows, scoringMode } = normalizeTickTableOptions(question?.options);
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
    // Floor, never round: three of four rows with two marks used to round 1.5 up to 2.
    const score =
      totalRows > 0 ? Math.min(maxMarks, Math.floor((correctRows / totalRows) * maxMarks)) : 0;

    return {
      score,
      maxMarks,
      isCorrect: totalRows > 0 && correctRows === totalRows,
      scoringMode: "per_row",
      correctRows,
      totalRows,
      truePositives: correctRows,
      falsePositives: totalRows - correctRows,
      missedCount: totalRows - correctRows,
    };
  }

  if (scoringMode === "per_column") {
    // The paper sometimes awards a mark per whole column being right rather than per row:
    // a column counts only when every cell in it matches what the paper expects.
    const columnCount = columns.length;
    let correctColumns = 0;
    for (let col = 0; col < columnCount; col += 1) {
      const wholeColumn = rows.every((row) => {
        const picked = Array.isArray(selection[row.id]) ? selection[row.id] : [];
        return picked.includes(col) === row.correct.includes(col);
      });
      if (wholeColumn) correctColumns += 1;
    }
    const score =
      columnCount > 0
        ? Math.min(maxMarks, Math.floor((correctColumns / columnCount) * maxMarks))
        : 0;
    return {
      score,
      maxMarks,
      isCorrect: columnCount > 0 && correctColumns === columnCount,
      scoringMode: "per_column",
      correctColumns,
      totalColumns: columnCount,
      truePositives: correctColumns,
      falsePositives: columnCount - correctColumns,
      missedCount: columnCount - correctColumns,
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

  const netCorrect = Math.max(0, truePositives - falsePositives);
  // Floor, never round: three of four target ticks with two marks used to round 1.5 up to 2.
  const score =
    totalTargetTicks > 0
      ? Math.min(maxMarks, Math.floor((netCorrect / totalTargetTicks) * maxMarks))
      : 0;

  const isFullyCorrect =
    totalTargetTicks > 0 && truePositives === totalTargetTicks && falsePositives === 0;

  return {
    score,
    maxMarks,
    isCorrect: isFullyCorrect,
    scoringMode: "net_ticks",
    truePositives,
    falsePositives,
    missedCount: Math.max(0, totalTargetTicks - truePositives),
  };
}