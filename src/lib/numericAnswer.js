// src/lib/numericAnswer.js
//
// "numeric": a calculation where the answer is a number, optionally with its own
// unit box and with the mark scheme's own rounding allowed.
//
// Two published rules drive this format:
//   1. Rounding: "For questions in which the number of significant figures required
//      is not stated, credit should be awarded for correct answers when rounded by
//      the examiner to the number of significant figures given in the mark scheme"
//      (0610 mark schemes, generic guidance). So the accepted rounding comes from the
//      mark scheme's written answer, not from a guess.
//   2. Method marks: a process mark ("MP1 selection of values from the graph") can
//      never be judged from the final number. This format only auto-marks the answer
//      marks; any `workingMarks` stay for the student to tick against the mark scheme,
//      exactly as the written format already does.
//
// Reference cases:
//   safe: 0610/31 May/June 2026 8(b)(ii) "1150 (%)", 2 marks, "1150 with no working
//         = 2 marks" -> the answer alone carries both marks.
//   not safe: 0610/41 May/June 2024 6(a)(i) "- 64 (%)", 3 marks = MP1 selection of
//         values, MP2 calculation, MP3 rounding to 2 s.f. -> keep it written.
//
// options:
// {
//   "value": 1150,
//   "unit": "%",
//   "unitAccepted": ["%", "percent", "per cent"],
//   "valueMarks": 2,
//   "unitMarks": 0,
//   "tolerance": 0,          // absolute, e.g. 0.05
//   "min": null, "max": null, // accepted range from the mark scheme, if it gives one
//   "accepted": [1150],      // extra accepted values
//   "sf": null, "dp": null,  // accepted rounding: any value that rounds to `value`
//   "workingMarks": 0,       // process marks that stay self-marked
//   "displayAnswer": "1150 %"
// }

export function normalizeNumericOptions(rawOptions) {
  let parsed = rawOptions;
  if (typeof rawOptions === "string") {
    try {
      parsed = JSON.parse(rawOptions);
    } catch {
      parsed = {};
    }
  }

  const num = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
  const value = num(parsed?.value);
  const accepted = Array.isArray(parsed?.accepted)
    ? parsed.accepted.map(num).filter((n) => n !== null && Number.isFinite(n))
    : [];

  return {
    value: Number.isFinite(value) ? value : null,
    unit: parsed?.unit == null ? "" : String(parsed.unit).trim(),
    unitAccepted: Array.isArray(parsed?.unitAccepted)
      ? parsed.unitAccepted.map((u) => String(u ?? "").trim()).filter(Boolean)
      : [],
    valueMarks: Number(parsed?.valueMarks) > 0 ? Number(parsed.valueMarks) : 1,
    unitMarks: Number(parsed?.unitMarks) > 0 ? Number(parsed.unitMarks) : 0,
    tolerance: Number(parsed?.tolerance) > 0 ? Number(parsed.tolerance) : 0,
    min: Number.isFinite(num(parsed?.min)) ? num(parsed.min) : null,
    max: Number.isFinite(num(parsed?.max)) ? num(parsed.max) : null,
    accepted,
    sf: Number(parsed?.sf) > 0 ? Math.floor(Number(parsed.sf)) : null,
    dp: Number(parsed?.dp) >= 0 && parsed?.dp !== null && parsed?.dp !== "" ? Math.floor(Number(parsed.dp)) : null,
    workingMarks: Number(parsed?.workingMarks) > 0 ? Number(parsed.workingMarks) : 0,
    displayAnswer: parsed?.displayAnswer ? String(parsed.displayAnswer) : null,
  };
}

// "1,150" / "1 150" / "-64" / "−64" / "2.5e3" / "1150%" all read as numbers.
// "1,150" / "1 150" / "-64" / "−64" / "2.5e3" / "1150%" all read as numbers.
// A comma is a decimal separator on an Arabic keyboard as often as it is a thousands separator:
// "2,5" is two and a half and "1,150" is one thousand one hundred and fifty. The rule, in order:
// both separators present -> the last one is the decimal; commas only and more than one -> they
// group thousands; one comma -> thousands only when it splits a 1-3 digit head from exactly three
// digits, and a leading zero is never a thousands group, so "0,150" is nought point one five.
function normalizeNumberSeparators(input) {
  const s = String(input).replace(/[\s\u00a0]/g, "");
  const commas = (s.match(/,/g) || []).length;
  const dots = (s.match(/\./g) || []).length;
  if (!commas) return s;
  if (!dots && commas > 1) return s.replace(/,/g, "");
  if (!dots && commas === 1) {
    const [head, tail] = s.split(",");
    const thousands = /^\d{1,3}$/.test(head) && /^\d{3}$/.test(tail) && head !== "0";
    return thousands ? `${head}${tail}` : `${head}.${tail}`;
  }
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) return s.replace(/\./g, "").replace(/,([^,]*)$/, ".$1");
  return s.replace(/,/g, "");
}

export function parseNumericInput(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  let s = String(raw).trim();
  if (!s) return null;
  s = s
    .replace(/[\u2212\u2013\u2014]/g, "-")
    .replace(/\u00a0/g, "")
    .replace(/^\+/, "")
    .replace(/%$/, "");
  // Separators are settled before the shape check: a decimal comma is not punctuation to strip.
  s = normalizeNumberSeparators(s);
  if (!/^-?\d*\.?\d+(?:e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// "cm^3", "cm³", "CM3" and "cm cubed" are the same unit; "per cent" is "%".
export function normalizeUnit(raw) {
  let s = String(raw ?? "").toLowerCase().trim();
  if (!s) return "";
  s = s
    .replace(/\u00b2/g, "2")
    .replace(/\u00b3/g, "3")
    .replace(/\s+/g, "")
    .replace(/\^/g, "")
    .replace(/percent|per-cent/g, "%")
    .replace(/cubed$/, "3")
    .replace(/squared$/, "2")
    .replace(/\.$/, "");
  return s;
}

function approx(a, b) {
  if (a === b) return true;
  const scale = Math.max(1, Math.abs(a), Math.abs(b));
  return Math.abs(a - b) <= 1e-9 * scale;
}

function roundsTo(candidate, target, { sf, dp }) {
  // The declared precision has to describe the key itself before it can credit anything. A row
  // that says dp: 0 for a value of 0.42 is contradictory, and comparing after rounding then
  // accepts any number that rounds to the same integer: 0.43, 0.1, even 4.9 all paid for 0.42.
  // With a coherent row the rounding still credits a more precise correct answer, which is what
  // the mark schemes ask for, but never a different number.
  if (dp !== null && dp !== undefined) {
    if (!approx(Number(target.toFixed(dp)), target)) return false;
    return approx(Number(candidate.toFixed(dp)), target);
  }
  if (sf !== null && sf !== undefined) {
    if (!approx(Number(target.toPrecision(sf)), target)) return false;
    return approx(Number(candidate.toPrecision(sf)), target);
  }
  return false;
}

export function isNumericValueAccepted(candidate, options) {
  if (candidate === null || !Number.isFinite(candidate)) return false;
  const o = options;
  if (o.accepted.some((a) => approx(a, candidate))) return true;
  if (o.min !== null && o.max !== null && candidate >= o.min - 1e-9 && candidate <= o.max + 1e-9) {
    return true;
  }
  if (o.tolerance > 0 && o.value !== null && Math.abs(candidate - o.value) <= o.tolerance + 1e-9) {
    return true;
  }
  if (o.value !== null && approx(o.value, candidate)) return true;
  if (o.value !== null && roundsTo(candidate, o.value, o)) return true;
  return false;
}

export function isUnitAccepted(rawUnit, options) {
  const o = options;
  if (o.unitMarks <= 0) return true;
  const given = normalizeUnit(rawUnit);
  if (!given) return false;
  const list = o.unitAccepted.length ? o.unitAccepted : o.unit ? [o.unit] : [];
  return list.some((u) => normalizeUnit(u) === given);
}

export function hasAnyNumericEntry(answer) {
  if (!answer || typeof answer !== "object") return false;
  return (
    String(answer.value ?? "").trim().length > 0 ||
    String(answer.unit ?? "").trim().length > 0
  );
}

export function gradeNumericAnswer(question, rawAnswer = {}) {
  const options = normalizeNumericOptions(question?.options);
  const maxMarks = Number(question?.max_marks) || 1;
  const answer = rawAnswer && typeof rawAnswer === "object" ? rawAnswer : { value: rawAnswer };

  const parsedValue = parseNumericInput(answer.value);
  const valueOk = isNumericValueAccepted(parsedValue, options);
  const unitOk = isUnitAccepted(answer.unit, options);

  // Marks this format is allowed to award. Process marks are never auto-awarded.
  const autoMax = Math.max(0, Math.min(maxMarks, maxMarks - options.workingMarks));
  const awarded = (valueOk ? options.valueMarks : 0) + (unitOk ? options.unitMarks : 0);
  const score = Math.max(0, Math.min(autoMax, awarded));

  return {
    score,
    maxMarks,
    autoMax,
    isCorrect: score === maxMarks && options.workingMarks === 0,
    answerComplete: score === autoMax,
    valueOk,
    unitOk,
    parsedValue,
    expectedValue: options.value,
    expectedUnit: options.unit,
    displayAnswer:
      options.displayAnswer ??
      (options.value === null ? "" : `${options.value}${options.unit ? ` ${options.unit}` : ""}`),
    methodMarksToSelfMark: options.workingMarks,
  };
}
