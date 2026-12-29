// src/lib/equation.js
//
// "equation": a chemical equation the student writes or completes, judged by rule.
//
// The comparison is between two canonical forms, never between two strings. A student who writes
// "SO2 + 2H2S → 3S + 2H2O" has the same equation as "2H2S + SO2 → 3S + 2H2O": the species are the
// same, the coefficients are the same, only the order differs, and the paper does not care about
// order. Comparing strings would mark the first one wrong.
//
//   parseFormula("Fe(OH)3")   -> { elements: { Fe:1, O:3, H:3 }, charge: 0 }
//   parseFormula("Fe3+")      -> { elements: { Fe:1 }, charge: 3 }
//   parseEquation("2H2S + SO2 → 3S + 2H2O")
//     -> { left: [{formula:"H2S",coef:2},...], right: [...], arrow: "→" }
//
// Nothing here decides chemistry: it only counts atoms and charges. Whether the equation is the
// right one is the `accepted` list's job, written from the Cambridge mark scheme.

const ARROWS = ["⇌", "→", "->", "=", "⟶"];

function splitTopLevel(text, separators) {  const out = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "(" || ch === "[") depth += 1;
    if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    if (depth === 0 && separators.includes(ch)) {
      out.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  out.push(current);
  return out.map((part) => part.trim()).filter(Boolean);
}

// One formula, with its own charge and any leading coefficient.
export function parseFormula(raw) {
  let text = String(raw ?? "").trim();
  if (!text) return null;

  // A coefficient is the run of digits before the first capital letter or bracket.
  const coefMatch = /^(\d+)\s*(?=[A-Z(])/.exec(text);
  const coef = coefMatch ? Number(coefMatch[1]) : 1;
  if (coefMatch) text = text.slice(coefMatch[0].length);

  // State symbols are printed, never part of the formula.
  text = text.replace(/\((?:aq|s|l|g)\)/gi, "").trim();

  // A trailing charge: "3+", "+3", "+", "–", "-", "2-".
  let charge = 0;
  const tail = /(\d*)\s*([+\-\u2013])\s*$/.exec(text);
  if (tail) {
    const magnitude = tail[1] ? Number(tail[1]) : 1;
    charge = /[+\u2013-]/.test(tail[2]) && tail[2] !== "+" ? -magnitude : magnitude;
    text = text.slice(0, tail.index).trim();
  }

  const elements = {};
  let i = 0;
  const stack = [];
  let current = elements;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "(" || ch === "[") {
      const group = {};
      stack.push(current);
      current = group;
      i += 1;
      continue;
    }
    if (ch === ")" || ch === "]") {
      i += 1;
      let multiplier = 1;
      let digits = "";
      while (i < text.length && /[0-9]/.test(text[i])) digits += text[i++];
      if (digits) multiplier = Number(digits);
      const parent = stack.pop() || elements;
      for (const [key, value] of Object.entries(current)) {
        parent[key] = (parent[key] || 0) + value * multiplier;
      }
      current = parent;
      continue;
    }
    if (/[A-Z]/.test(ch)) {
      let symbol = ch;
      i += 1;
      while (i < text.length && /[a-z]/.test(text[i])) symbol += text[i++];
      let digits = "";
      while (i < text.length && /[0-9]/.test(text[i])) digits += text[i++];
      current[symbol] = (current[symbol] || 0) + (digits ? Number(digits) : 1);
      continue;
    }
    if (ch === "•" || ch === "*") {
      i += 1;
      continue;
    }
    i += 1; // stray character: spaces, dots between hydrate parts
  }

  // A lone electron is a species on a half-equation, not a typo: "Cl–(aq) → Cl2(g) + e–" carries one.
  if (text === "e" || text === "E") return { elements: {}, charge: charge || -1, coef };

  // A hydrate written "ZnSO4.7H2O" arrives as one string with a dot; treat the dot as a separator
  // only when it sits between a formula and a coefficient.
  if (Object.keys(elements).length === 0) return null;
  return { elements, charge, coef };
}

// Every atom on one side, multiplied by the coefficient.
function sideAtoms(species) {
  const totals = {};
  let charge = 0;
  let coefSum = 0;
  for (const item of species) {
    const parsed = parseFormula(item.formula);
    if (!parsed) return null;
    const factor = item.coef == null ? 1 : Number(item.coef);
    if (!Number.isFinite(factor) || factor <= 0) return null;
    coefSum += factor;
    charge += parsed.charge * factor;
    for (const [element, count] of Object.entries(parsed.elements)) {
      totals[element] = (totals[element] || 0) + count * factor;
    }
  }
  return { totals, charge, coefSum };
}

// '+' is both a species separator and a charge sign: in "H+ + OH–" the first '+' is part of the
// hydrogen ion. Cambridge prints a separator with a space on each side, so that is what splits a
// side; a side written without spaces falls back to the plain character.
function splitSpecies(side) {
  const spaced = side
    .split(/\s\+\s/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (spaced.length > 1) return spaced;
  return splitTopLevel(side, "+");
}

export function parseEquation(raw) {
  const text = String(raw ?? "").replace(/\u2192/g, "→").trim();
  if (!text) return null;
  const arrow = ARROWS.find((a) => text.includes(a)) || "→";
  const [leftText, ...rest] = text.split(arrow);
  const rightText = rest.join(arrow);
  if (!rightText) return null;

  const readSide = (side) =>
    splitSpecies(side).map((part) => {
      const parsed = parseFormula(part);
      return { formula: part.replace(/^\d+\s*(?=[A-Z(])/, "").trim(), coef: parsed ? parsed.coef : 1 };
    });

  return { left: readSide(leftText), right: readSide(rightText), arrow };
}

// Two equations are the same when both sides hold the same atoms and the same charge, whatever the
// order and whatever the size of the coefficients (an equation multiplied through is the same
// equation: 4H2 + 2O2 → 4H2O is 2H2 + O2 → 2H2O).
export function sameEquation(a, b) {
  const pa = typeof a === "string" ? parseEquation(a) : a;
  const pb = typeof b === "string" ? parseEquation(b) : b;
  if (!pa || !pb) return false;

  const normalise = (equation) => {
    const left = sideAtoms(equation.left);
    const right = sideAtoms(equation.right);
    if (!left || !right) return null;
    const net = {};
    for (const [element, count] of Object.entries(left.totals)) net[element] = (net[element] || 0) + count;
    for (const [element, count] of Object.entries(right.totals)) net[element] = (net[element] || 0) - count;
    return { net, charge: left.charge - right.charge, scale: left.coefSum + right.coefSum };
  };

  const na = normalise(pa);
  const nb = normalise(pb);
  if (!na || !nb) return false;

  // The species themselves must match, not just the atom balance: "H2 + O2 → H2O2" balances and is
  // not the same equation as "2H2 + O2 → 2H2O".
  const speciesKey = (equation) => {
    const one = (side) =>
      side
        .map((item) => {
          const parsed = parseFormula(item.formula);
          const counts = parsed ? Object.entries(parsed.elements).sort().map(([k, v]) => `${k}${v}`).join("") : "";
          return `${counts}${parsed && parsed.charge ? parsed.charge : ""}`;
        })
        .sort()
        .join("|");
    return `${one(equation.left)}=>${one(equation.right)}`;
  };
  if (speciesKey(pa) !== speciesKey(pb)) return false;

  const keys = new Set([...Object.keys(na.net), ...Object.keys(nb.net)]);
  for (const key of keys) {
    if (Math.abs((na.net[key] || 0) - (nb.net[key] || 0)) > 1e-9) return false;
  }
  if (Math.abs(na.charge - nb.charge) > 1e-9) return false;

  // Coefficients must agree up to a common factor.
  const ratio = na.scale / nb.scale;
  if (!Number.isFinite(ratio) || ratio <= 0) return false;
  const leftA = na.scale;
  const leftB = nb.scale * ratio;
  return Math.abs(leftA - leftB) < 1e-9;
}

// The grading entry point, same shape as the other formats.
export function gradeEquation(question, answer = "") {
  const maxMarks = Number(question?.max_marks) || 1;
  const accepted = Array.isArray(question?.options?.accepted) ? question.options.accepted : [];
  const text = String(answer ?? "").trim();
  const isCorrect = Boolean(text) && accepted.some((candidate) => sameEquation(text, candidate));
  return { score: isCorrect ? maxMarks : 0, maxMarks, isCorrect, answer: text, accepted };
}

// ---------------------------------------------------------------------------
// "complete": the paper prints the skeleton and the student fills the missing species. 0620/41
// M/J 21 asks: "Complete the equation for the decomposition of hydrated zinc nitrate.
// 2Zn(NO3)2•6H2O → ZnO + NO2 + O2 + H2O".
//
// The student's answer is assembled with the printed parts put back, then compared as an equation:
// the blanks are judged in the context the paper printed them in, not on their own.
//
// options:
// {
//   "type": "equation",
//   "mode": "complete",
//   "skeleton": {
//     "left":  [{ "formula": "Zn(NO3)2•6H2O", "coef": 2, "given": true }],
//     "right": [{ "formula": "ZnO" }, { "formula": "NO2" }, { "formula": "O2" }, { "formula": "H2O" }]
//   },
//   "accepted": ["2Zn(NO3)2•6H2O → 2ZnO + 4NO2 + O2 + 12H2O"]
// }
function assembleSide(species, answers, offset) {
  let used = 0;
  const parts = [];
  for (const item of species) {
    const given = item.given !== false && item.given !== undefined ? item.given : false;
    if (given) {
      parts.push(`${item.coef ? item.coef : ""}${item.formula}`.trim());
      continue;
    }
    const answer = answers[offset + used] ?? {};
    used += 1;
    const coef = Number(answer.coef);
    const formula = String(answer.formula ?? item.formula ?? "").trim();
    if (!formula) return { text: "", filled: used };
    parts.push(`${Number.isFinite(coef) && coef > 1 ? coef : ""}${formula}`);
  }
  return { text: parts.join(" + "), filled: used };
}

export function gradeComplete(question, answers = []) {
  const maxMarks = Number(question?.max_marks) || 1;
  const accepted = Array.isArray(question?.options?.accepted) ? question.options.accepted : [];
  const skeleton = question?.options?.skeleton ?? { left: [], right: [] };
  const list = Array.isArray(answers) ? answers : [];

  const left = assembleSide(skeleton.left ?? [], list, 0);
  const right = assembleSide(skeleton.right ?? [], list, left.filled);
  const text = `${left.text} → ${right.text}`;
  const isCorrect = Boolean(left.text && right.text) && accepted.some((candidate) => sameEquation(text, candidate));

  return { score: isCorrect ? maxMarks : 0, maxMarks, isCorrect, text, accepted };
}
// "balance": the equation is printed with its blanks and the student supplies the coefficients.
// 0620/41 M/J 25 asks exactly this: "Balance the symbol equation: 4NH3 + ....O2 ....NO + ....H2O".
//
// options:
// {
//   "type": "equation",
//   "mode": "balance",
//   "skeleton": { "left": ["NH3", "O2"], "right": ["NO", "H2O"] },
//   "accepted": [[4, 5, 4, 6]]        // one vector per accepted answer, left side first
// }
export function gradeBalance(question, coefficients = []) {
  const maxMarks = Number(question?.max_marks) || 1;
  const accepted = Array.isArray(question?.options?.accepted) ? question.options.accepted : [];
  const given = Array.isArray(coefficients) ? coefficients.map((c) => Number(c)) : [];
  const isCorrect =
    given.length > 0 &&
    given.every((c) => Number.isInteger(c) && c > 0) &&
    accepted.some(
      (vector) =>
        Array.isArray(vector) &&
        vector.length === given.length &&
        vector.every((c, i) => Number(c) === given[i])
    );
  return { score: isCorrect ? maxMarks : 0, maxMarks, isCorrect, coefficients: given, accepted };
}

// Every blank filled with a whole number above zero, and one entry per blank. A student who leaves a
// blank empty, types a fraction, or cannot be scored must be told which of the three it was.
export function validateBalanceOptions(options, { maxMarks = 0, blankCount = 0 } = {}) {
  const accepted = Array.isArray(options?.accepted) ? options.accepted : [];
  if (!accepted.length) {
    return { ok: false, error: "A balance question needs at least one accepted coefficient vector." };
  }
  for (const vector of accepted) {
    if (!Array.isArray(vector) || vector.length !== blankCount) {
      return {
        ok: false,
        error: `Each accepted answer needs exactly ${blankCount} coefficients, one per blank.`,
      };
    }
    if (!vector.every((c) => Number.isInteger(Number(c)) && Number(c) > 0)) {
      return { ok: false, error: "Coefficients are whole numbers above zero." };
    }
  }
  if (Number(maxMarks) < 1) return { ok: false, error: "A balance question needs at least one mark." };
  return { ok: true };
}
