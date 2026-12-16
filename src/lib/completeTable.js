// src/lib/completeTable.js

function cleanText(val) {
  return String(val ?? "")
    .toLowerCase()
    .trim()
    .replace(/[.,;:!?()'"`]/g, "")
    .replace(/\s+/g, " ");
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

export function normalizeCompleteTableOptions(rawOptions) {
  let parsed = rawOptions;
  if (typeof rawOptions === "string") {
    try {
      parsed = JSON.parse(rawOptions);
    } catch {
      parsed = {};
    }
  }

  const columns = Array.isArray(parsed?.columns)
    ? parsed.columns.map((c) => String(c ?? "").trim())
    : [];

  // بنك الاختيارات المشترك لخانات Tap-to-Fill (اختياري)
  const choiceBank = Array.isArray(parsed?.choiceBank)
    ? parsed.choiceBank.map((c) => String(c ?? "").trim()).filter(Boolean)
    : [];

  // رابط صورة الجدول الأصلية عشان نخفيها من أزرار الصور ومنكررش الجدول قدام الطالب
  const sourceTableImage = parsed?.sourceTableImage || null;

  const rows = Array.isArray(parsed?.rows)
    ? parsed.rows.map((r, rIdx) => ({
        id: r?.id ?? `row_${rIdx}`,
        title: r?.title ? String(r.title) : null,
        cells: Array.isArray(r?.cells)
          ? r.cells.map((cell, cIdx) => {
              const kind =
                cell?.kind === "short" ||
                cell?.kind === "choice" ||
                cell?.kind === "symbol"
                  ? cell.kind
                  : "given";
              const cellId = cell?.id ?? `r${rIdx}_c${cIdx}`;
              const label = cell?.label ?? columns[cIdx] ?? `Column ${cIdx + 1}`;

              if (kind === "given") {
                return { id: cellId, kind, label, text: String(cell?.text ?? "") };
              }

              const accepted = Array.isArray(cell?.accepted)
                ? cell.accepted.map((a) => String(a).trim()).filter(Boolean)
                : cell?.answer
                  ? [String(cell.answer).trim()]
                  : [];

              return {
                id: cellId,
                kind,
                label,
                placeholder: cell?.placeholder || (kind === "choice" ? "Tap to choose..." : "Type answer..."),
                accepted,
                displayAnswer: String(cell?.displayAnswer ?? accepted[0] ?? ""),
                // لو الخانة ليها اختيارات خاصة بيها بدل البنك المشترك
                choices: Array.isArray(cell?.choices) ? cell.choices : null,
                strictExact: Boolean(cell?.strictExact),
                marks: Number(cell?.marks) || 1,
              };
            })
          : [],
      }))
    : [];

  return { columns, choiceBank, sourceTableImage, rows };
}

export function getEditableCells(rawOptions) {
  const { rows } = normalizeCompleteTableOptions(rawOptions);
  return rows.flatMap((r) => r.cells.filter((c) => c.kind !== "given"));
}

export function hasAnyTableEntry(answers) {
  if (!answers || typeof answers !== "object") return false;
  return Object.values(answers).some((v) => String(v ?? "").trim().length > 0);
}

export function isCellAnswerCorrect(cell, rawInput) {
  const input = cleanText(rawInput);
  if (!input || !cell.accepted?.length) return false;

  return cell.accepted.some((accRaw) => {
    const target = cleanText(accRaw);
    if (!target) return false;
    if (input === target) return true;

    // للـ Tap-to-Fill أو الحروف المفردة أو الأرقام: تطابق تام فقط
    const isShortOrNumeric =
      cell.kind === "choice" ||
      cell.kind === "symbol" ||
      cell.strictExact ||
      target.length < 5 ||
      /^\d+(\.\d+)?$/.test(target);

    if (isShortOrNumeric) return false;

    // تسامح في غلطة إملائية واحدة للكلمات من 5 حروف فأكتر (زي mitochondria / glucose)
    const maxDist = target.length >= 9 ? 2 : 1;
    return levenshtein(input, target) <= maxDist;
  });
}

export function gradeCompleteTable(question, rawAnswers = {}) {
  const editable = getEditableCells(question?.options);
  const answers = rawAnswers && typeof rawAnswers === "object" ? rawAnswers : {};
  const maxMarks = Number(question?.max_marks) || editable.length || 1;

  const cellResults = {};
  let earnedRaw = 0;
  let totalRaw = 0;
  let correctCells = 0;

  editable.forEach((cell) => {
    const ok = isCellAnswerCorrect(cell, answers[cell.id]);
    cellResults[cell.id] = {
      isCorrect: ok,
      expected: cell.displayAnswer,
      userValue: String(answers[cell.id] ?? "").trim(),
    };
    totalRaw += cell.marks;
    if (ok) {
      earnedRaw += cell.marks;
      correctCells += 1;
    }
  });

  const score =
    totalRaw > 0
      ? Math.min(maxMarks, Math.round((earnedRaw / totalRaw) * maxMarks))
      : 0;

  return {
    score,
    maxMarks,
    isCorrect: editable.length > 0 && correctCells === editable.length,
    correctCells,
    totalCells: editable.length,
    cellResults,
  };
}