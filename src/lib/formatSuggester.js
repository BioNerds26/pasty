// src/lib/formatSuggester.js
//
// Suggests an answer format from the question text and the mark scheme text.
// Deterministic and rule-based: no AI, no network, no cost. It never overrides a choice
// the admin or the row already made; it only proposes.
//
// The rules follow the same evidence RULES.md uses:
//   comparison       the scheme scores "similarities to max n" / "differences to max n", or
//                    writes two or more paired "whereas" statements
//   distinct_answers the scheme says "any two from" a short closed list and the stem asks the
//                    student to state or name that many things
//   numeric          the stem asks for a calculation, the scheme's answer is a number, and
//                    the scheme says the answer alone earns full marks
//   written          everything else, including every case where a process mark or an open
//                    answer ("AVP") makes a closed list unsafe

const clean = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const lower = (v) => clean(v).toLowerCase();

function schemeLines(markScheme) {
  return String(markScheme ?? "")
    .split(/\r?\n|;/)
    .map((l) => l.replace(/^\s*(?:[•·*-]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
}

const OPEN_SET = /\bavp\b|any other (?:valid|suitable|reasonable|appropriate)|any (?:other )?appropriate/;
const PAIR_CAPS = /(?:similarities?|differences?)\s+to\s+max/;
const ANY_N_FROM = /\bany (one|two|three|four|five|\d)\s+from\b/;
const NAMING_STEM = /\bstate the names?\b|\bname (?:two|three|four|one)\b|\b(state|give|list)\b[^.]{0,40}\b(two|three|four|one)\b/;
const CALC_STEM = /\bcalculate\b|\bwork out\b|\bwhat is the (?:rate|percentage|ratio|mean|average)\b|\bhow many\b/;
const PROCESS = /\bmp\d\b|selection of (?:values|data)|correct calculation|correct rounding|\becf\b|error carried forward/;
const NO_WORKING = /no working/i;

function isNumericAnswerLine(line) {
  const t = line
    .replace(/[()]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/;$/, "")
    .trim();
  return /^[-\u2212\u2013]?\s*\d+(?:[.,]\d+)?\s*(?:%|[a-z]{1,3}\d?|\u00b0c)?$/i.test(t);
}

export function suggestFormat({ stem = "", markScheme = "", maxMarks = 0, paper = "" } = {}) {
  const s = lower(stem);
  const m = lower(markScheme);
  const lines = schemeLines(markScheme);
  const contentLines = lines.filter((l) => !/^mp\d\b/i.test(l));
  const paired = lines.filter((l) => /\bwhereas\b/.test(l.toLowerCase()));

  if (PAIR_CAPS.test(m) || paired.length >= 2) {
    return {
      format: "comparison",
      confidence: "high",
      reason: "the mark scheme scores similarities or differences, or writes each comparison as a pair",
    };
  }

  const anyN = m.match(ANY_N_FROM);
  if (anyN && NAMING_STEM.test(s)) {
    if (OPEN_SET.test(m)) {
      return {
        format: "written",
        confidence: "low",
        reason: "the scheme leaves an open route (AVP), so a closed list would mark valid answers wrong",
      };
    }
    const shortItems = contentLines.every((line) =>
      line
        .split("/")
        .map((alt) => alt.trim())
        .filter(Boolean)
        .every((alt) => alt.split(/\s+/).length <= 5)
    );
    if (shortItems) {
      return {
        format: "distinct_answers",
        confidence: "high",
        reason: `the scheme says "any ${anyN[1]} from" a short closed list and the stem asks for that many`,
      };
    }
    return {
      format: "distinct_answers",
      confidence: "low",
      reason: 'the scheme says "any ... from" but the listed items are long sentences',
    };
  }

  if (CALC_STEM.test(s)) {
    const answerLine = lines.find((l) => isNumericAnswerLine(l));
    if (answerLine && NO_WORKING.test(m)) {
      return {
        format: "numeric",
        confidence: "high",
        reason: "the scheme's answer is a number and it says the answer alone earns full marks",
      };
    }
    if (PROCESS.test(m)) {
      return {
        format: "written",
        confidence: "high",
        reason: "the scheme awards process marks (selection, calculation, rounding or ecf) that a number cannot show",
      };
    }
    if (answerLine) {
      return {
        format: "numeric",
        confidence: "low",
        reason: "the scheme's answer is a number, but nothing says the answer alone earns full marks",
      };
    }
  }

  return {
    format: "written",
    confidence: "high",
    reason: "no closed list, number or paired comparison the mark scheme can be checked against",
  };
}
