// src/lib/completeTable.js
import { normalizeThresholds, thresholdMarks } from "./scoreThresholds.js";

function cleanText(val) {
  return String(val ?? "")
    .toLowerCase()
    .trim()
    // A full stop between two digits is a decimal point, not punctuation: stripping it made "14"
    // and "1.4" the same answer, so a student who dropped the point was credited for a value ten
    // times too big. Every other full stop is still punctuation and still goes.
    .replace(/(\d)\.(\d)/g, "$1\u0000$2")
    .replace(/[.,;:!?()'"`]/g, "")
    .replace(/\u0000/g, ".")
    .replace(/\s+/g, " ");
}

// A second, looser normalisation used only for a free-text cell (never for a choice, symbol or
// strict cell). A hyphen, a dash or a slash is a word break, not a different word, and a, an and
// the carry no marking meaning: "water bath with a thermostat" is the same answer as the scheme's
// "water-bath with thermostat".
const IGNORED_WORDS = new Set(["a", "an", "the"]);

function looseText(val) {
  return cleanText(val)
    .replace(/[-\u2010-\u2015/]/g, " ")
    .split(" ")
    .filter((w) => w && !IGNORED_WORDS.has(w))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

// The shortest word that may stand for a longer one: "thermostat" for "thermostatically" (the
// shorter word is the whole start of the longer one), but never "thermometer", which only shares
// "thermo" and is a different piece of equipment. Eight letters is the floor, so short answers
// such as "lid", "bath" or "water" can never be stretched this way.
const STEM_MIN = 8;

function stemMatches(short, long) {
  return short.length >= STEM_MIN && long.length > short.length && long.startsWith(short);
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

  // Heading cells: the top row of the table, which the paper sometimes asks the student to write
  // ("headings to include the test and the drink identified"). They are ordinary cells: the same
  // kinds, the same accepted lists, the same matcher, and they can belong to a group. A row that
  // declares none is untouched, which is every row that existed before this.
  const headings = Array.isArray(parsed?.headings)
    ? parsed.headings.map((cell, hIdx) => {
        const kind =
          cell?.kind === "short" || cell?.kind === "choice" || cell?.kind === "symbol"
            ? cell.kind
            : "short";
        const cellId = cell?.id ?? `h${hIdx}`;
        const label = cell?.label ?? columns[hIdx] ?? `Heading ${hIdx + 1}`;
        const accepted = Array.isArray(cell?.accepted)
          ? cell.accepted.map((a) => String(a).trim()).filter(Boolean)
          : cell?.answer
            ? [String(cell.answer).trim()]
            : [];
        const rawMarks = cell?.marks;
        const cellMarks = rawMarks === null || rawMarks === undefined || rawMarks === "" ? 1 : Number(rawMarks);
        return {
          id: cellId,
          kind,
          label,
          placeholder: cell?.placeholder || (kind === "choice" ? "Tap to choose..." : "Type heading..."),
          accepted,
          displayAnswer: String(cell?.displayAnswer ?? accepted[0] ?? ""),
          choices: Array.isArray(cell?.choices) ? cell.choices : null,
          strictExact: Boolean(cell?.strictExact),
          marks: Number.isFinite(cellMarks) && cellMarks >= 0 ? cellMarks : 1,
        };
      })
    : [];

  // Linked cells: a group earns its marks only when every cell in it is right, and a cell
  // inside a group earns nothing on its own. A table with no groups scores exactly as before.
  const groups = Array.isArray(parsed?.groups)
    ? parsed.groups.map((g, i) => {
        const cells = Array.isArray(g?.cells)
          ? g.cells.map((c) => String(c ?? "").trim()).filter(Boolean)
          : [];
        const marks = Number(g?.marks);
        // How a group earns. "correct" is the original and the default: every cell in it must be
        // right. "complete" is the paper's other kind of mark, the one that pays for recording a
        // value in every cell of a set whether or not each value is right ("records the full set of
        // values" beside "all values correct" are two separate printed marks). A row that does not
        // ask for it scores exactly as before, because the absent value reads as "correct".
        const mode = g?.mode === "complete" ? "complete" : "correct";
        return {
          id: String(g?.id ?? `group_${i}`),
          cells,
          marks: Number.isFinite(marks) && marks >= 0 ? marks : null,
          mode,
        };
      })
    : [];

  // Paired cells: two or more cells that only mean something together. Each cell is matched by its
  // own accepted list as usual, and then the unit is credited only if the set of answers is one of
  // the accepted combinations. Marked separately, a student who writes the right reagent beside the
  // wrong result is paid for both; the paper would give him nothing. A row that declares no pairs is
  // untouched, which is every row that existed before this.
  const pairs = Array.isArray(parsed?.pairs)
    ? parsed.pairs.map((p, i) => {
        const cells = Array.isArray(p?.cells)
          ? p.cells.map((c) => String(c ?? "").trim()).filter(Boolean)
          : [];
        const marks = Number(p?.marks);
        const combinations = Array.isArray(p?.combinations)
          ? p.combinations
              .filter((combo) => Array.isArray(combo) && combo.length === cells.length)
              .map((combo) => combo.map((a) => String(a ?? "").trim()))
          : [];
        return {
          id: String(p?.id ?? `pair_${i}`),
          cells,
          marks: Number.isFinite(marks) && marks >= 0 ? marks : null,
          combinations,
        };
      })
    : [];

  // Opt-in: cells named here must all hold different answers. A repeat earns once.
  const distinctCells = Array.isArray(parsed?.distinctCells)
    ? parsed.distinctCells.map((c) => String(c ?? "").trim()).filter(Boolean)
    : [];

  // Optional: answers that mean the same thing, so "amylase" in one cell and "carbohydrase" in
  // another cannot both earn. Keys and values are compared after canonicalAnswer, so a row only
  // has to list the spellings it already accepts.
  const distinctAliases =
    parsed?.distinctAliases && typeof parsed.distinctAliases === "object" && !Array.isArray(parsed.distinctAliases)
      ? parsed.distinctAliases
      : {};

  // Opt-in, second list: cells named here must hold different answers from each other, but a repeat
  // costs only the cell that repeats. distinctCells costs the whole row, which is right when the row
  // is one example; it is wrong when the row is a name and its matching feature, because the name is
  // still a correct answer and the paper marks the two separately.
  const distinctCellsOnly = Array.isArray(parsed?.distinctCellsOnly)
    ? parsed.distinctCellsOnly.map((c) => String(c ?? "").trim()).filter(Boolean)
    : [];

  return { columns, choiceBank, sourceTableImage, headings, rows, groups, pairs, distinctCells, distinctAliases, distinctCellsOnly };

}

export function getEditableCells(rawOptions) {
  const { headings, rows } = normalizeCompleteTableOptions(rawOptions);
  return [
    ...headings.filter((c) => c.kind !== "given"),
    ...rows.flatMap((r) => r.cells.filter((c) => c.kind !== "given")),
  ];
}

export function hasAnyTableEntry(answers) {
  if (!answers || typeof answers !== "object") return false;
  return Object.values(answers).some((v) => String(v ?? "").trim().length > 0);
}

// Two answers that differ only by case, punctuation or a plural are the same answer when the
// question is whether two cells hold different ones.
export function canonicalAnswer(text) {
  const words = String(text ?? "")
    .toLowerCase()
    .replace(/[.,;:!?()'"`]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word));
  return words.sort().join(" ");
}

// A cell can accept a list ("carbon, hydrogen, oxygen"). The paper does not care what order the
// items are written in, so they are compared as a set. Both sides have to be a list: a single
// word, a letter or a number is never read as one, and an item missing or extra keeps the answer
// wrong, which is the difference between a list and a loose bag of words.
const LIST_SEPARATORS = /\s*(?:,|;|\/|&|\+|\u060c|\band\b|\bplus\b)\s*/i;

function splitListItems(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return [];
  return text.split(LIST_SEPARATORS).map((part) => part.trim()).filter(Boolean);
}

function listItems(raw) {
  // A gloss in brackets ("controls how much light enters (the pupil / eye)") is one answer with a
  // note in it, not a list: splitting it would invent items and accept nonsense in any order.
  if (/[()]/.test(String(raw ?? ""))) return null;
  const items = splitListItems(raw);
  if (items.length < 2) return null;
  // A single letter or a bare number is one answer, never a list item.
  if (items.some((item) => item.replace(/[^A-Za-z]/g, "").length < 2)) return null;
  if (items.some((item) => /^[-+]?\d+([.,]\d+)?$/.test(item))) return null;
  const cleaned = items.map((item) => cleanText(item)).filter(Boolean);
  return cleaned.length === items.length ? cleaned : null;
}

// One item against one item: exact, or the same one-slip spelling tolerance the whole-answer
// comparison already gives.
function listItemMatches(inputItem, targetItem) {
  if (inputItem === targetItem) return true;
  if (targetItem.length < 5) return false;
  const maxDist = targetItem.length >= 9 ? 2 : 1;
  return levenshtein(inputItem, targetItem) <= maxDist;
}

// One item to one item, every item used exactly once: a duplicate cannot stand in for a missing
// item, so "carbon, carbon, oxygen" does not answer "carbon, hydrogen, oxygen".
function listAnswersMatch(inputItems, targetItems) {
  if (inputItems.length !== targetItems.length) return false;
  const owner = new Array(targetItems.length).fill(-1);
  const assign = (i, seen) => {
    for (let j = 0; j < targetItems.length; j += 1) {
      if (seen[j] || !listItemMatches(inputItems[i], targetItems[j])) continue;
      seen[j] = true;
      if (owner[j] === -1 || assign(owner[j], seen)) {
        owner[j] = i;
        return true;
      }
    }
    return false;
  };
  for (let i = 0; i < inputItems.length; i += 1) {
    if (!assign(i, new Array(targetItems.length).fill(false))) return false;
  }
  return true;
}

// A genotype cell (AA, Aa, aa) is decided by case: lowercasing makes all three the same answer.
// A cell is compared as written only when its own accepted answers say case matters - two of them
// differing only by case, a homozygous pair (a letter doubled), or a short mixed-case token such
// as Aa or pH. Everything else keeps the lowercased comparison, so a cell accepting "lh" or "LV"
// still accepts "LH".
const HOMOZYGOUS_SHAPE = /^([A-Za-z])\1$/;
const SHORT_MIXED_CASE = /^(?=.{1,3}$)(?=.*[A-Z])(?=.*[a-z]).+$/;

function cleanExact(val) {
  return String(val ?? "")
    .trim()
    .replace(/[.,;:!?()'"`]/g, "")
    .replace(/\s+/g, " ");
}

// aA and Aa are the same genotype: the dominant allele is written first. AA, Aa and aa stay three
// different answers.
function canonicalPair(text) {
  const t = cleanExact(text);
  // Only a pair that differs in case is a genotype written the other way round: "aA" reads as
  // "Aa". "AA" and "aa" are homozygous and stay exactly as written.
  if (/^[A-Za-z]{2}$/.test(t) && t[0] !== t[1] && t[0].toLowerCase() === t[1].toLowerCase()) {
    return t[0].toUpperCase() + t[1].toLowerCase();
  }
  return t;
}

export function caseMatters(cell) {
  const accepted = (cell.accepted ?? []).map((a) => String(a).trim()).filter(Boolean);
  if (accepted.some((a) => accepted.some((b) => a !== b && a.toLowerCase() === b.toLowerCase()))) return true;
  return accepted.some((a) => HOMOZYGOUS_SHAPE.test(a) || SHORT_MIXED_CASE.test(a));
}

// Polarity: a sentence that denies the accepted answer must not earn the mark for it. The matcher
// below compares words and never reads a "not", so "not muscles contract" scored for "muscle
// contraction" through the stem rule, "no antibiotics" scored for "antibiotics" through the token
// set, and a two-letter negation prefix slipped past the edit-distance tolerance ("unsaturated" for
// "saturated"). This is a guard at the top of the comparison, before any of those rules.
//
// It is a comparison, not a verdict on meaning: the two answers must deny the same number of the
// same words, and neither may carry a negated form of a word the other has plainly. It cannot tell
// a right contrast ("a thermostat, not a thermometer") from a wrong denial, and it does not try:
// that needs the whole sentence read, which is what the second opinion is for. It also does not
// make anything new pass; it only stops a denial paying.
const NEGATION_WORDS = new Set([
  "not", "no", "never", "without", "none", "cannot", "nor", "neither",
  "lack", "lacks", "lacking", "absent", "insufficient", "zero", "non",
]);
const NEGATION_PREFIXES = ["un", "in", "im", "ir", "il", "non", "dis"];

function polarityWords(text) {
  return String(text ?? "")
    .toLowerCase()
    // The apostrophe is kept here, unlike cleanText: "doesn't" has to be read as a negation, and
    // stripping the apostrophe first would leave "doesnt", which is a different word to this guard.
    .replace(/[.,;:!?()"`]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (/n't$/.test(word) ? "not" : word.replace(/'s$/, "")));
}

export function samePolarity(studentAnswer, acceptedAnswer) {
  const student = polarityWords(studentAnswer);
  const accepted = polarityWords(acceptedAnswer);
  const studentNeg = student.filter((word) => NEGATION_WORDS.has(word));
  const acceptedNeg = accepted.filter((word) => NEGATION_WORDS.has(word));
  if (studentNeg.length !== acceptedNeg.length) return false;
  if (studentNeg.some((word) => !acceptedNeg.includes(word))) return false;
  for (const prefix of NEGATION_PREFIXES) {
    if (accepted.some((word) => word.length >= 4 && student.includes(prefix + word) && !accepted.includes(prefix + word))) return false;
    if (student.some((word) => word.length >= 4 && accepted.includes(prefix + word) && !student.includes(prefix + word))) return false;
  }
  return true;
}

// The local form of the polarity guard: a negation only denies the answer when it sits in the same
// clause, immediately before the word that matched. "no exoskeleton" denies "exoskeletons";
// "the exoskeleton is present, not absent" does not deny it, because the "not" belongs to another
// clause. Punctuation is kept as its own token so a comma, a full stop or a dash ends the search.
const NEG_WINDOW = 3;
const CLAUSE_BREAK = /^[,;:.!?()\u2013\u2014]$/;

function polarityTokens(text) {
  const raw = String(text ?? "").toLowerCase().match(/[a-z0-9']+|[.,;:!?()\u2013\u2014]|\S/g) || [];
  return raw.map((token) => (/n't$/.test(token) ? "not" : token.replace(/'s$/, "")));
}

function deniedAt(tokens, index) {
  for (let k = 1; k <= NEG_WINDOW && index - k >= 0; k += 1) {
    const previous = tokens[index - k];
    if (CLAUSE_BREAK.test(previous)) return false;
    if (NEGATION_WORDS.has(previous)) return true;
  }
  return false;
}

// A word the student wrote in a negated form of a word the scheme accepts ("unsaturated" for
// "saturated"). This is a spelling relation, not a position, so it stays a whole-answer check.
function negatedFormOfAccepted(rawInput, accRaw) {
  const student = polarityWords(rawInput);
  const accepted = polarityWords(accRaw);
  for (const prefix of NEGATION_PREFIXES) {
    if (accepted.some((word) => word.length >= 4 && student.includes(prefix + word) && !accepted.includes(prefix + word))) return true;
    if (student.some((word) => word.length >= 4 && accepted.includes(prefix + word) && !student.includes(prefix + word))) return true;
  }
  return false;
}

function acceptedMatches(cell, accRaw, rawInput) {
  const input = cleanText(rawInput);
  if (!input || !accRaw) return false;

  // A word the student negated with a prefix is not the word the scheme accepts.
  if (negatedFormOfAccepted(rawInput, accRaw)) return false;

  // Cells whose own answers say case matters are compared as written, and exactly: no typo
  // tolerance, because "AA" and "Aa" are one letter apart and mean different genotypes.
  if (caseMatters(cell)) {
    const want = canonicalPair(accRaw);
    return Boolean(want) && canonicalPair(rawInput) === want;
  }

  // A choice cell or a cell the author marked strict takes an exact answer and nothing else.
  if (cell.kind === "choice" || cell.kind === "symbol" || cell.strictExact) {
    return cleanText(accRaw) === input;
  }

  const inputList = listItems(rawInput);
  const target = cleanText(accRaw);
  if (!target) return false;
  if (input === target) return true;
  const targetList = listItems(accRaw);
  if (inputList && targetList && listAnswersMatch(inputList, targetList)) return true;

  // The same answer with a hyphen written as a space, or with an article added or left out.
  const loose = looseText(rawInput);
  if (loose) {
    const looseTarget = looseText(accRaw);
    if (looseTarget && looseTarget === loose) return true;

    // One word that is the whole start of a word the scheme accepts (thermostat / thermostatically).
    const acceptedWords = (looseTarget || "").split(" ").filter(Boolean);
    const tokens = polarityTokens(rawInput);
    if (tokens.some((token, index) =>
      /^[a-z0-9]+$/.test(token) &&
      acceptedWords.some((word2) => stemMatches(token, word2)) &&
      !deniedAt(tokens, index)
    )) return true;
  }

  // تسامح في غلطة إملائية واحدة للكلمات من 5 حروف فأكتر (زي mitochondria / glucose)
  const isShortOrNumeric = target.length < 5 || /^\d+(\.\d+)?$/.test(target);
  if (isShortOrNumeric) return false;
  const maxDist = target.length >= 9 ? 2 : 1;
  return levenshtein(input, target) <= maxDist;
}

export function isCellAnswerCorrect(cell, rawInput) {
  if (!cleanText(rawInput) || !cell.accepted?.length) return false;
  return cell.accepted.some((accRaw) => acceptedMatches(cell, accRaw, rawInput));
}

export function gradeCompleteTable(question, rawAnswers = {}, options = {}) {
  // Cell ids the second opinion accepted: a free-text cell the matcher rejected may still be
  // right in a student's own words. This only ever turns a wrong into a right.
  const secondOpinionAccepted =
    options.secondOpinionAccepted instanceof Set
      ? options.secondOpinionAccepted
      : new Set(options.secondOpinionAccepted ?? []);
  const editable = getEditableCells(question?.options);
  const { rows, groups, distinctCells, distinctAliases, distinctCellsOnly } = normalizeCompleteTableOptions(question?.options);
  const answers = rawAnswers && typeof rawAnswers === "object" ? rawAnswers : {};
  const maxMarks = Number(question?.max_marks) || editable.length || 1;

  const { pairs } = normalizeCompleteTableOptions(question?.options);
  // A paired cell earns nothing on its own, exactly like a grouped one: its marks belong to the unit.
  const groupedIds = new Set([...groups.flatMap((g) => g.cells), ...pairs.flatMap((p) => p.cells)]);
  const editableIds = new Set(editable.map((c) => c.id));
  const cellResults = {};
  const groupResults = {};
  const groupErrors = [];
  const secondOpinion = [];

  let earnedRaw = 0;
  let totalRaw = 0;
  let correctCells = 0;

  editable.forEach((cell) => {
    const ok = secondOpinionAccepted.has(cell.id) || isCellAnswerCorrect(cell, answers[cell.id]);
    const typed = String(answers[cell.id] ?? "").trim();
    if (
      !ok &&
      typed.length >= 2 &&
      cell.marks > 0 &&
      Array.isArray(cell.accepted) &&
      cell.accepted.length > 0 &&
      cell.kind !== "choice" &&
      cell.kind !== "symbol" &&
      !cell.strictExact
    ) {
      // One entry per rejected free-text cell; the caller asks for all of them at once.
      secondOpinion.push({ cellId: cell.id, answer: typed, marks: cell.marks, expected: cell.displayAnswer });
    }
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
    const allCorrect = group.cells.every((id) => cellResults[id]?.isCorrect);
    // A completeness group pays for a value in every cell, right or wrong, but it is not "correct"
    // unless every value is right: the question's own isCorrect still has to mean what it says.
    const filled = group.cells.every((id) => String(cellResults[id]?.userValue ?? "").trim().length > 0);
    const paid = group.mode === "complete" ? filled : allCorrect;
    groupResults[group.id] = {
      isCorrect: allCorrect,
      earned: paid ? group.marks : 0,
      marks: group.marks,
      ...(group.mode === "complete" ? { mode: "complete", filled } : {}),
    };
    totalRaw += group.marks;
    if (paid) earnedRaw += group.marks;
  }

  const pairResults = {};
  const pairErrors = [];
  for (const pair of pairs) {
    const missing = pair.cells.filter((id) => !editableIds.has(id));
    if (!pair.cells.length || missing.length || pair.marks === null) {
      pairErrors.push(
        !pair.cells.length
          ? `Pair "${pair.id}" has no cells.`
          : missing.length
            ? `Pair "${pair.id}" refers to ${missing.join(", ")}, which is not an editable cell in this table.`
            : `Pair "${pair.id}" needs a number of marks.`
      );
      pairResults[pair.id] = { isCorrect: false, earned: 0, marks: 0, error: true };
      continue;
    }
    // The combination rule, over answers the ordinary matcher has already judged per cell: a
    // combination is satisfied when every cell in it credits that cell's own accepted list. No
    // second matcher.
    const cellById = new Map(editable.map((c) => [c.id, c]));
    const satisfied = pair.combinations.find((combo) =>
      combo.every((entry, idx) => {
        const cell = cellById.get(pair.cells[idx]);
        return cell ? isCellAnswerCorrect({ ...cell, accepted: [entry] }, answers[cell.id]) : false;
      })
    );
    const ok = Boolean(satisfied);
    pairResults[pair.id] = {
      isCorrect: ok,
      earned: ok ? pair.marks : 0,
      marks: pair.marks,
      matched: satisfied ?? null,
    };
    totalRaw += pair.marks;
    if (ok) earnedRaw += pair.marks;
  }
  if (pairErrors.length) {
    console.error("complete_table: unusable pair definition", pairErrors);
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
  if (distinctCells.length || distinctCellsOnly.length) {
    const byId = new Map(editable.map((c) => [c.id, c]));
    // A duplicate answer makes the whole row it appears in a repeat, not just the one cell: the
    // paper asks for two different examples, so the second example's other cells belong to the
    // same repeated answer and cannot earn on their own.
    const rowOf = new Map();
    for (const row of rows) for (const cell of row.cells) rowOf.set(cell.id, row);
    // What a repeated answer costs. A cell inside a group has no marks of its own, so the repeat
    // costs the group; a one-mark-per-row table is all groups, and without this a repeat there
    // would cost nothing at all.
    const failGroupOf = (id) => {
      for (const group of groups) {
        if (!group.cells.includes(id)) continue;
        const groupResult = groupResults[group.id];
        if (!groupResult) continue;
        // A cell inside a group stands for its own share of the group's marks, not the whole
        // group: a repeated answer costs what that one cell was worth. A group that is already
        // failing on a wrong cell has nothing left to take, and is left alone.
        if (!groupResult.isCorrect && groupResult.deducted === undefined) continue;
        const share = group.marks / Math.max(1, group.cells.length);
        const deducted = groupResult.deducted ?? 0;
        const take = Math.max(0, Math.min(share, group.marks - deducted));
        groupResult.deducted = deducted + take;
        groupResult.earned = Math.max(0, group.marks - groupResult.deducted);
        groupResult.isCorrect = false;
        groupResult.duplicate = true;
        earnedRaw -= take;
      }
    };
    const failRepeat = (id) => {
      const result = cellResults[id];
      if (result) result.duplicate = true;
      duplicateCells.push(id);
      failGroupOf(id);
      if (groupedIds.has(id)) return;
      const cell = byId.get(id);
      if (cell && cell.marks > 0) earnedRaw -= cell.marks;
      const row = rowOf.get(id);
      const rowCells = row ? row.cells.map((c) => c.id).filter((cid) => cid !== id) : [];
      for (const otherId of rowCells) {
        const other = byId.get(otherId);
        if (!other || groupedIds.has(otherId) || !(other.marks > 0)) continue;
        const otherResult = cellResults[otherId];
        if (!otherResult?.isCorrect || otherResult.duplicate) continue;
        otherResult.duplicate = true;
        duplicateCells.push(otherId);
        earnedRaw -= other.marks;
      }
    };
    // The second list: a repeat costs only the cell that repeats, never its row.
    const failCellOnly = (id) => {
      const result = cellResults[id];
      if (result) result.duplicate = true;
      duplicateCells.push(id);
      failGroupOf(id);
      if (groupedIds.has(id)) return;
      const cell = byId.get(id);
      if (cell && cell.marks > 0) earnedRaw -= cell.marks;
    };
    const keyOf = (result) => {
      const canonical = canonicalAnswer(result.userValue);
      const alias = Object.entries(distinctAliases).find(([from]) => canonicalAnswer(from) === canonical);
      return alias ? `alias:${String(alias[1]).trim().toLowerCase()}` : `text:${canonical}`;
    };
    const checkList = (ids, onRepeat, alreadyChecked) => {
      const seen = new Map();
      ids.forEach((id) => {
        if (alreadyChecked.has(id)) return;
        const cell = byId.get(id);
        if (!cell) {
          distinctProblems.push(`Distinct cell "${id}" is not an editable cell in this table.`);
          return;
        }
        // A 0-mark cell outside a group earns nothing, so it can neither lose a mark nor block full
        // marks. Inside a group the marks belong to the group, so it is checked there instead.
        if (!groupedIds.has(id) && !(cell.marks > 0)) return;
        const result = cellResults[id];
        if (!result?.isCorrect) return;
        const key = keyOf(result);
        if (seen.has(key)) {
          onRepeat(id);
          return;
        }
        seen.set(key, id);
      });
    };
    const checked = new Set();
    checkList(distinctCells, failRepeat, checked);
    distinctCells.forEach((id) => checked.add(id));
    checkList(distinctCellsOnly, failCellOnly, checked);
    if (distinctProblems.length) {
      // Nothing on the page can explain this to the student, so it goes to the console.
      console.error("complete_table: unusable distinct cells", distinctProblems);
    }
  }

  // Full marks means every marked cell and every group is right. A 0-mark cell is a companion
  // box: it has to be filled in, but it earns nothing, so it cannot block full marks either.
  const markedCells = editable.filter((cell) => cell.marks > 0 && !groupedIds.has(cell.id));
  const correctMarkedCells = markedCells.filter((cell) => cellResults[cell.id]?.isCorrect).length;

  // A band table the row declares ("6 correct = 5, 4 or 5 = 4, 3 = 3") replaces the proportional
  // rule completely: the printed bands are a fact about the paper's mark scheme, and linear scaling
  // pays one mark less on every rung below the top. A row that declares no bands scores exactly as
  // it did before.
  const thresholds = normalizeThresholds(question?.options?.thresholds);
  // Floor, never round: partial credit must not hand out a mark that has not been earned, and the
  // floor is applied last, after groups and duplicates have taken their marks off earnedRaw.
  // Three of four cells with two marks used to round 1.5 up to 2, full marks with one blank.
  const score = thresholds.length
    ? Math.min(maxMarks, thresholdMarks(thresholds, correctMarkedCells))
    : totalRaw > 0
      ? Math.min(maxMarks, Math.floor((earnedRaw / totalRaw) * maxMarks))
      : 0;

  return {
    score,
    maxMarks,
    isCorrect:
      markedCells.length + groups.length + pairs.length > 0 &&
      correctMarkedCells === markedCells.length &&
      groups.every((g) => groupResults[g.id]?.isCorrect) &&
      pairs.every((p) => pairResults[p.id]?.isCorrect) &&
      duplicateCells.length === 0,

    correctCells,
    totalCells: editable.length,
    correctMarkedCells,
    totalMarkedCells: markedCells.length,
    groups: groupResults,
    groupErrors,
    pairs: pairResults,
    pairErrors,
    duplicateCells,
    distinctProblems,

    cellResults,
    // Rejected free-text cells worth a second look. Empty when there is nothing to ask about.
    secondOpinion,
  };
}
// ---------------------------------------------------------------------------------------------
// The admin form's reader for a complete table.
//
// A complete table is written as one JSON object in the question form, so the save path has to
// turn that object into the table the student answers and refuse anything a student could not
// answer: a row that does not line up with the column headings, a fill-in cell with no accepted
// answer, a group that names a cell that is not in the table, or a table worth fewer marks than
// the question says. -> { ok: true, value } or { ok: false, error } for the admin to read.

const CELL_KINDS = ["given", "short", "choice"];
const EPSILON = 1e-9;

export function validateCompleteTableOptions(rawOptions, { maxMarks = 0 } = {}) {
  let raw = rawOptions;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch (err) {
      return { ok: false, error: `Format settings are not valid JSON (${err.message}).` };
    }
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Format settings must be a JSON object: { ... }." };
  }

  // A cell whose kind is mistyped would be saved as a given cell, which the student cannot fill
  // in, so the kind is checked before normalisation quietly turns it into one.
  const rawRows = Array.isArray(raw.rows) ? raw.rows : [];
  for (let r = 0; r < rawRows.length; r += 1) {
    const cells = Array.isArray(rawRows[r]?.cells) ? rawRows[r].cells : [];
    for (let c = 0; c < cells.length; c += 1) {
      const kind = cells[c]?.kind;
      if (kind != null && !CELL_KINDS.includes(kind)) {
        return {
          ok: false,
          error: `Row ${r + 1}, cell ${c + 1}: kind must be "given", "short" or "choice" (found ${JSON.stringify(kind)}).`,
        };
      }
    }
  }

  // A combination whose length does not match its pair would be dropped by normalisation, which
  // would then report "no combinations" and send the author looking in the wrong place.
  const rawPairs = Array.isArray(raw.pairs) ? raw.pairs : [];
  for (let i = 0; i < rawPairs.length; i += 1) {
    const cells = Array.isArray(rawPairs[i]?.cells) ? rawPairs[i].cells : [];
    const combos = Array.isArray(rawPairs[i]?.combinations) ? rawPairs[i].combinations : [];
    for (const combo of combos) {
      if (Array.isArray(combo) && cells.length && combo.length !== cells.length) {
        return {
          ok: false,
          error: `Pair ${i + 1}: a combination has ${combo.length} entries but the pair has ${cells.length} cells. Every combination needs one entry per cell.`,
        };
      }
    }
  }

  const table = normalizeCompleteTableOptions(raw);
  const cap = Number(maxMarks) || 0;

  if (!table.columns.length) {
    return {
      ok: false,
      error: 'Add a columns list with one heading per column, e.g. "columns": ["test-tube", "observation"].',
    };
  }
  if (!table.rows.length) {
    return { ok: false, error: "Add at least one row to rows." };
  }

  const seenIds = new Set();
  for (let h = 0; h < table.headings.length; h += 1) {
    const cell = table.headings[h];
    if (seenIds.has(cell.id)) {
      return { ok: false, error: `The heading cell id "${cell.id}" is used twice. Every cell needs its own id.` };
    }
    seenIds.add(cell.id);
  }
  for (let r = 0; r < table.rows.length; r += 1) {
    const row = table.rows[r];
    if (row.cells.length !== table.columns.length) {
      return {
        ok: false,
        error: `Row ${r + 1} has ${row.cells.length} cell${row.cells.length === 1 ? "" : "s"} but the table has ${table.columns.length} columns. Every row needs one cell per column.`,
      };
    }
    for (const cell of row.cells) {
      if (seenIds.has(cell.id)) {
        return { ok: false, error: `The cell id "${cell.id}" is used twice. Every cell needs its own id.` };
      }
      seenIds.add(cell.id);
    }
  }

  const editable = getEditableCells(table);
  if (!editable.length) {
    return {
      ok: false,
      error: 'Every cell is "given", so there is nothing for the student to fill in. Mark at least one cell as "short" or "choice".',
    };
  }

  for (const cell of editable) {
    if (!cell.accepted.length) {
      return { ok: false, error: `The fill-in cell "${cell.id}" has no accepted answer. Add accepted: [ ... ] to it.` };
    }
    if (cell.kind === "choice" && !(cell.choices?.length || table.choiceBank.length)) {
      return {
        ok: false,
        error: `The choice cell "${cell.id}" has nothing to choose from. Give it its own choices: [ ... ] or add a choiceBank to the table.`,
      };
    }
  }

  const editableIds = new Set(editable.map((c) => c.id));
  const rawGroups = Array.isArray(raw.groups) ? raw.groups : [];
  const groupedIds = new Set();
  for (const group of table.groups) {
    if (!group.cells.length) {
      return { ok: false, error: `The group "${group.id}" names no cells.` };
    }
    for (const id of group.cells) {
      if (!editableIds.has(id)) {
        return {
          ok: false,
          error: `The group "${group.id}" names "${id}", which is not a fill-in cell in this table.`,
        };
      }
      groupedIds.add(id);
    }
    if (group.marks === null) {
      return { ok: false, error: `The group "${group.id}" needs a number of marks.` };
    }
    const rawMode = rawGroups.find((g) => String(g?.id ?? "") === group.id)?.mode;
    if (rawMode != null && rawMode !== "correct" && rawMode !== "complete") {
      return {
        ok: false,
        error: `The group "${group.id}" has mode ${JSON.stringify(rawMode)}. Use "correct" (every cell right) or "complete" (every cell filled).`,
      };
    }
  }

  for (const pair of table.pairs) {
    if (!pair.cells.length) {
      return { ok: false, error: `The pair "${pair.id}" names no cells.` };
    }
    if (pair.marks === null) {
      return { ok: false, error: `The pair "${pair.id}" needs a number of marks.` };
    }
    for (const id of pair.cells) {
      if (!editableIds.has(id)) {
        return {
          ok: false,
          error: `The pair "${pair.id}" names "${id}", which is not a fill-in cell in this table.`,
        };
      }
      groupedIds.add(id);
    }
    if (!pair.combinations.length) {
      return {
        ok: false,
        error: `The pair "${pair.id}" has no accepted combinations. List them as arrays, one entry per cell, e.g. [["benedict's", "blue"]].`,
      };
    }
    for (const combo of pair.combinations) {
      if (combo.length !== pair.cells.length) {
        return {
          ok: false,
          error: `A combination on the pair "${pair.id}" has ${combo.length} entries but the pair has ${pair.cells.length} cells.`,
        };
      }
      if (combo.some((entry) => !entry)) {
        return { ok: false, error: `A combination on the pair "${pair.id}" has an empty entry.` };
      }
    }
  }

  for (const list of [table.distinctCells, table.distinctCellsOnly]) {
    for (const id of list) {
      if (!editableIds.has(id)) {
        return { ok: false, error: `"${id}" is named as a distinct cell but is not a fill-in cell in this table.` };
      }
    }
  }

  // A table worth fewer marks than the question can never be fully scored, so it is refused here
  // rather than saved and discovered by a student who cannot reach full marks.
  if (cap > 0) {
    const cellMarks = editable.filter((c) => !groupedIds.has(c.id)).reduce((sum, c) => sum + c.marks, 0);
    const groupMarks = table.groups.reduce((sum, g) => sum + g.marks, 0);
    const pairMarks = table.pairs.reduce((sum, p) => sum + (p.marks ?? 0), 0);
    const total = cellMarks + groupMarks + pairMarks;
    if (total + EPSILON < cap) {
      return {
        ok: false,
        error: `The cells are worth ${Number(total.toFixed(2))} mark${total === 1 ? "" : "s"} but max marks is ${cap}, so a student could never reach full marks. Add marks to the cells or lower the max marks.`,
      };
    }
  }

  return {
    ok: true,
    value: {
      columns: table.columns,
      rows: table.rows,
      ...(table.headings.length ? { headings: table.headings } : {}),
      ...(table.pairs.length ? { pairs: table.pairs } : {}),
      ...(table.groups.length
        ? {
            // The default mode is left off the saved object, so a row that does not use it is
            // written back exactly as it was found.
            groups: table.groups.map((g) =>
              g.mode === "complete"
                ? { id: g.id, cells: g.cells, marks: g.marks, mode: g.mode }
                : { id: g.id, cells: g.cells, marks: g.marks }
            ),
          }
        : {}),
      ...(table.distinctCells.length ? { distinctCells: table.distinctCells } : {}),
      ...(table.distinctCellsOnly.length ? { distinctCellsOnly: table.distinctCellsOnly } : {}),
      ...(Object.keys(table.distinctAliases).length ? { distinctAliases: table.distinctAliases } : {}),
      ...(table.choiceBank.length ? { choiceBank: table.choiceBank } : {}),
      ...(table.sourceTableImage ? { sourceTableImage: table.sourceTableImage } : {}),
    },
  };
}
