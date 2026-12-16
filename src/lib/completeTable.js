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
                cell?.kind === "short" || cell?.kind === "choice"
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

              // A cell the author marked 0 earns nothing but still has to be filled in.
              // 0 is a real value here: only an absent or unreadable mark falls back to 1.
              const rawMarks = cell?.marks;
              const cellMarks =
                rawMarks === null || rawMarks === undefined || rawMarks === ""
                  ? 1
                  : Number(rawMarks);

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
                marks: Number.isFinite(cellMarks) && cellMarks >= 0 ? cellMarks : 1,
              };
            })
          : [],
      }))
    : [];

  // Linked cells: a group earns its marks only when every cell in it is right, and a cell
  // inside a group earns nothing on its own. A table with no groups scores exactly as before.
  const groups = Array.isArray(parsed?.groups)
    ? parsed.groups.map((g, i) => {
        const cells = Array.isArray(g?.cells)
          ? g.cells.map((c) => String(c ?? "").trim()).filter(Boolean)
          : [];
        const marks = Number(g?.marks);
        return {
          id: String(g?.id ?? `group_${i}`),
          cells,
          marks: Number.isFinite(marks) && marks >= 0 ? marks : null,
        };
      })
    : [];

  // Opt-in: cells named here must all hold different answers. A repeat earns once.
  const distinctCells = Array.isArray(parsed?.distinctCells)
    ? parsed.distinctCells.map((c) => String(c ?? "").trim()).filter(Boolean)
    : [];

  return { columns, choiceBank, sourceTableImage, rows, groups, distinctCells };
}

export function getEditableCells(rawOptions) {
  const { rows } = normalizeCompleteTableOptions(rawOptions);
  return rows.flatMap((r) => r.cells.filter((c) => c.kind !== "given"));
}

export function hasAnyTableEntry(answers) {
  if (!answers || typeof answers !== "object") return false;
  return Object.values(answers).some((v) => String(v ?? "").trim().length > 0);
}

// "carbon, hydrogen, oxygen" and "oxygen, hydrogen, carbon" are the same answer: the paper asks
// for a set of items, not for an order. Only used when both sides really are lists of two or more.
function answerItems(text) {
  const parts = String(text ?? "")
    .toLowerCase()
    .replace(/[.;:!?]/g, " ")
    .split(/\s*(?:,|\band\b|&|\/)\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length >= 2 ? Array.from(new Set(parts)) : null;
}

function sameItemSet(input, target) {
  const a = answerItems(input);
  const b = answerItems(target);
  if (!a || !b || a.length !== b.length) return false;
  return a.every((item) => b.includes(item));
}

export function isCellAnswerCorrect(cell, rawInput) {
  const input = cleanText(rawInput);
  if (!input || !cell.accepted?.length) return false;

  return cell.accepted.some((accRaw) => {
    const target = cleanText(accRaw);
    if (!target) return false;
    if (input === target) return true;
    // cleanText drops the commas, so the item split runs on the text as typed.
    if (sameItemSet(String(rawInput ?? ""), String(accRaw ?? ""))) return true;

    // للـ Tap-to-Fill أو الحروف المفردة أو الأرقام: تطابق تام فقط
    const isShortOrNumeric =
      cell.kind === "choice" ||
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
  const { groups, distinctCells } = normalizeCompleteTableOptions(question?.options);
  const answers = rawAnswers && typeof rawAnswers === "object" ? rawAnswers : {};
  const maxMarks = Number(question?.max_marks) || editable.length || 1;

  const groupedIds = new Set(groups.flatMap((g) => g.cells));
  const editableIds = new Set(editable.map((c) => c.id));
  const cellResults = {};
  const groupResults = {};
  const groupErrors = [];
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
    correctCells += ok ? 1 : 0;
    // A cell inside a group earns nothing on its own: its marks belong to the group.
    if (groupedIds.has(cell.id)) return;
    totalRaw += cell.marks;
    if (ok) earnedRaw += cell.marks;
  });

  for (const group of groups) {
    const missing = group.cells.filter((id) => !editableIds.has(id));
    if (!group.cells.length || missing.length || group.marks === null) {
      // A group that cannot be scored is reported, never silently awarded or ignored.
      groupErrors.push(
        !group.cells.length
          ? `Group "${group.id}" has no cells.`
          : missing.length
            ? `Group "${group.id}" refers to ${missing.join(", ")}, which is not an editable cell in this table.`
            : `Group "${group.id}" needs a number of marks.`
      );
      groupResults[group.id] = { isCorrect: false, earned: 0, marks: 0, error: true };
      continue;
    }
    const ok = group.cells.every((id) => cellResults[id]?.isCorrect);
    groupResults[group.id] = { isCorrect: ok, earned: ok ? group.marks : 0, marks: group.marks };
    totalRaw += group.marks;
    if (ok) earnedRaw += group.marks;
  }

  if (groupErrors.length) {
    // A group that cannot be scored is a fault in the question row, not a student error:
    // nothing on the page shows it, so it goes to the console to be diagnosable.
    console.error("complete_table: unusable group definition", groupErrors);
  }

  // Cells named in options.distinctCells must all hold different answers: a table asking for two
  // different examples cannot be answered with the same one twice and earn twice. This runs after
  // the group scoring and before the marks are scaled, so a duplicate comes off the raw marks.
  const duplicateCells = [];
  const distinctProblems = [];
  if (distinctCells.length) {
    const byId = new Map(editable.map((c) => [c.id, c]));
    const seen = new Map();
    distinctCells.forEach((id) => {
      const cell = byId.get(id);
      if (!cell) {
        distinctProblems.push(`Distinct cell "${id}" is not an editable cell in this table.`);
        return;
      }
      if (groupedIds.has(id)) {
        distinctProblems.push(`Distinct cell "${id}" is inside a group, so it has no marks of its own to lose.`);
        return;
      }
      // A 0-mark cell earns nothing, so it can neither lose a mark nor block full marks.
      if (!(cell.marks > 0)) return;
      const result = cellResults[id];
      if (!result?.isCorrect) return;
      const key = String(result.userValue ?? "").trim().toLowerCase().replace(/\s+/g, " ");
      if (seen.has(key)) {
        duplicateCells.push(id);
        result.duplicate = true;
        earnedRaw -= cell.marks;
        return;
      }
      seen.set(key, id);
    });
    if (distinctProblems.length) {
      // Nothing on the page can explain this to the student, so it goes to the console.
      console.error("complete_table: unusable distinct cells", distinctProblems);
    }
  }

  // Full marks means every marked cell and every group is right. A 0-mark cell is a companion
  // box: it has to be filled in, but it earns nothing, so it cannot block full marks either.
  const markedCells = editable.filter((cell) => cell.marks > 0 && !groupedIds.has(cell.id));
  const correctMarkedCells = markedCells.filter((cell) => cellResults[cell.id]?.isCorrect).length;

  // Floor, never round: partial credit must not hand out a mark that has not been earned, and the
  // floor is applied last, after groups and duplicates have taken their marks off earnedRaw.
  // Three of four cells with two marks used to round 1.5 up to 2, full marks with one blank.
  const score =
    totalRaw > 0
      ? Math.min(maxMarks, Math.floor((earnedRaw / totalRaw) * maxMarks))
      : 0;

  return {
    score,
    maxMarks,
    isCorrect:
      markedCells.length + groups.length > 0 &&
      correctMarkedCells === markedCells.length &&
      groups.every((g) => groupResults[g.id]?.isCorrect) &&
      duplicateCells.length === 0,
    correctCells,
    totalCells: editable.length,
    correctMarkedCells,
    totalMarkedCells: markedCells.length,
    groups: groupResults,
    groupErrors,
    duplicateCells,
    distinctProblems,
    cellResults,
  };
}