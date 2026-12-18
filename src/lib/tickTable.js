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
        // Cells the paper prints already ticked as a worked example. They are not part of the
        // student's answer: the box is drawn ticked and cannot be tapped, and it is never in
        // `correct`, so a student cannot earn or lose a mark on one. The complete table format has
        // carried the same idea as a cell of kind "given" for months; this is that idea, here.
        const givenRaw = Array.isArray(r?.given) ? r.given : [];
        const givenCols = givenRaw
          .map(Number)
          .filter((n) => Number.isInteger(n) && n >= 0 && n < columns.length);
        return {
          id: idx,
          text: String(r?.text ?? "").trim(),
          correct: Array.from(new Set(correctCols)).sort((a, b) => a - b),
          given: Array.from(new Set(givenCols)).sort((a, b) => a - b),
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
  const { columns, rows, scoringMode, tolerance, deductWrongTicks, thresholds } =
    normalizeTickTableOptions(question?.options);
  // A given box is not the student's to place, so it cannot be a false positive. An answer saved
  // before a row gained its given cells would otherwise start scoring as wrong the moment the data
  // is set, which is a nasty way for a fix to arrive.
  const raw = rawSelection && typeof rawSelection === "object" ? rawSelection : {};
  const selection = {};
  Object.entries(raw).forEach(([key, cols]) => {
    const given = rows.find((row) => String(row.id) === String(key))?.given ?? [];
    if (!Array.isArray(cols)) return;
    const kept = cols.filter((c) => !given.includes(Number(c)));
    if (kept.length) selection[key] = kept;
  });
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
    // Floor, never round: three of four rows with two marks used to round 1.5 up to 2.
    const score =
      totalRows > 0 ? Math.min(maxMarks, Math.floor((correctRows / totalRows) * maxMarks)) : 0;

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

  if (scoringMode === "per_column") {
    // The paper sometimes awards a mark per whole column being right rather than per row:
    // a column counts only when every cell in it matches what the paper expects, including a
    // column that is meant to be empty. A ladder, when the scheme states one, applies to the
    // number of columns credited; otherwise the marks are scaled and floored.
    // A column that no row is expected to tick is not a marking column: leaving it blank must
    // not earn a mark, so it counts neither as credited nor in the total.
    const columnCount = columns.length;
    const markable = [];
    for (let col = 0; col < columnCount; col += 1) {
      if (rows.some((row) => row.correct.includes(col))) markable.push(col);
    }
    const totalColumns = markable.length;
    let correctColumns = 0;
    for (const col of markable) {
      const wholeColumn = rows.every((row) => {
        const picked = Array.isArray(selection[row.id]) ? selection[row.id] : [];
        return picked.includes(col) === row.correct.includes(col);
      });
      if (wholeColumn) correctColumns += 1;
    }
    if (thresholds) {
      const ladder = ladderScore(correctColumns, thresholds, maxMarks);
      return {
        score: ladder,
        maxMarks,
        isCorrect: ladder === maxMarks,
        scoringMode: "per_column",
        model: "thresholds",
        credited: correctColumns,
        correctColumns,
        totalColumns,
        truePositives: correctColumns,
        falsePositives: totalColumns - correctColumns,
        missedCount: totalColumns - correctColumns,
      };
    }
    const score =
      totalColumns > 0
        ? Math.min(maxMarks, Math.floor((correctColumns / totalColumns) * maxMarks))
        : 0;
    return {
      score,
      maxMarks,
      isCorrect: totalColumns > 0 && correctColumns === totalColumns,
      scoringMode: "per_column",
      model: "legacy",
      correctColumns,
      totalColumns,
      truePositives: correctColumns,
      falsePositives: totalColumns - correctColumns,
      missedCount: totalColumns - correctColumns,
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
    model: "legacy",
    truePositives,
    falsePositives,
    missedCount: Math.max(0, totalTargetTicks - truePositives),
  };
}
// How many boxes the paper has already ticked for the student. The counter says so out loud: a
// student counting ten boxes on the paper and seeing a budget of eight will think the site is broken.
export function countGivenTicks(rawOptions) {
  const { rows } = normalizeTickTableOptions(rawOptions);
  return rows.reduce((sum, row) => sum + (row.given?.length ?? 0), 0);
}
