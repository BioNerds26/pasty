// src/lib/formatConversion.js
//
// Turning a written question into a rule-marked one, one row at a time, with the reasoning kept.
//
// The rule this file exists to enforce: a conversion is only automatic when the row already carries
// everything the new format needs. When it does not, the row is left exactly as it is and comes back
// as a question for a person. A wrong conversion breaks a question that worked; a missed conversion
// costs nothing.
//
// Nothing here writes. It takes rows in and returns a plan: `auto` changes with their payload, and
// `review` items with the reason they could not be decided.

const NUMBER = /^[-\u2212]?\s*\d+(?:[.,]\d+)?\s*(%|°c|g|kg|cm3|dm3|mol|kj|j|s|m\/s|cm|mm|m|nm)?$/i;

// A mark scheme line that is just an answer, with an optional unit: "63.6", "1150 (%)", "-64 (%)".
export function numericAnswerFrom(markScheme) {
  const lines = String(markScheme ?? '')
    .split(/\r?\n|;/)
    .map((line) => line.replace(/^\s*(?:[•·*-]|\d+[.)]|mp\d\b)\s*/i, '').trim())
    .filter(Boolean);
  if (!lines.length) return null;

  // Any process mark means the final number is not the whole answer, and a number box would award
  // full marks for an answer the examiner would only part-credit.
  const hasProcess = lines.some((line) =>
    /\bmp?\d\b|\bm\d\b|selection of (?:values|data)|correct calculation|correct rounding|\becf\b|error carried forward|working/i.test(line)
  );
  if (hasProcess) return { ok: false, reason: 'the mark scheme awards process marks, so the number alone is not the answer' };

  const candidates = lines.filter((line) => {
    const cleaned = line.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
    return NUMBER.test(cleaned);
  });
  if (candidates.length !== 1) {
    return { ok: false, reason: candidates.length ? 'the mark scheme gives more than one number' : 'the mark scheme has no plain number answer' };
  }

  const raw = candidates[0].replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  const match = /^([-\u2212]?\s*\d+(?:[.,]\d+)?)\s*(.*)$/.exec(raw);
  if (!match) return { ok: false, reason: 'the answer line could not be read as a number' };
  const value = Number(match[1].replace(',', '.').replace('\u2212', '-'));
  if (!Number.isFinite(value)) return { ok: false, reason: 'the answer line could not be read as a number' };
  const unit = (match[2] || '').trim();

  return {
    ok: true,
    options: {
      type: 'numeric',
      value,
      unit,
      unitAccepted: unit ? [unit] : [],
      valueMarks: 1,
      unitMarks: 0,
      displayAnswer: unit ? `${match[1].trim()} ${unit}` : match[1].trim(),
    },
  };
}

// The part of the row that decides whether a format change is safe.
export function proposeConversion(row, targetFormat) {
  const maxMarks = Number(row?.max_marks) || 0;
  const stem = String(row?.stem ?? '').trim();

  if (!stem) return { kind: 'review', reason: 'the row has no question text' };
  if (String(row?.format ?? '') === targetFormat) return { kind: 'skip', reason: 'already this format' };
  if (['numeric', 'comparison', 'distinct_answers'].includes(targetFormat) && maxMarks < 1) {
    return { kind: 'review', reason: 'the row has no marks set' };
  }

  if (targetFormat === 'numeric') {
    const answer = numericAnswerFrom(row?.mark_scheme);
    if (!answer.ok) return { kind: 'review', reason: answer.reason };
    return {
      kind: 'auto',
      options: { ...answer.options, valueMarks: maxMarks },
      reason: 'the mark scheme is a single number with no process marks',
    };
  }

  // A complete table needs its cells, a label diagram needs its labels: neither can be derived from
  // the text, so both always come back for a person to build.
  if (targetFormat === 'complete_table') {
    return { kind: 'review', reason: 'the table cells and their accepted answers have to be built from the printed table' };
  }
  if (targetFormat === 'label_diagram') {
    return { kind: 'review', reason: 'the labels and their positions have to be built from the printed figure' };
  }
  if (targetFormat === 'bank_selection') {
    return { kind: 'review', reason: 'the printed list and the accepted key have to be read off the paper and its mark scheme' };
  }
  if (targetFormat === 'equation') {
    return { kind: 'review', reason: 'the accepted equations have to be written from the mark scheme' };
  }
  if (targetFormat === 'ordering') {
    return { kind: 'review', reason: 'the correct order has to be read off the mark scheme' };
  }

  return { kind: 'review', reason: `no rule for ${targetFormat}` };
}

// Rows in, plan out. `candidates` is the part-level list (paper, session, variant, part, target).
export function planConversions(rows, candidates, { match } = {}) {
  const byKey = new Map();
  for (const row of rows) {
    const key = match ? match(row) : `${row.paper}|${row.session}|${row.variant ?? ""}|Q${row.question_number ?? ""}|${row.sub_label}`;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(row);
  }

  const plan = { auto: [], review: [], unmatched: [], ambiguous: [] };
  for (const candidate of candidates) {
    const key = `${candidate.paper}|${candidate.session}|${candidate.variant}|Q${candidate.question ?? ""}|${candidate.part}`;
    const found = byKey.get(key) ?? [];
    if (!found.length) {
      plan.unmatched.push(candidate);
      continue;
    }
    if (found.length > 1) {
      plan.ambiguous.push({ candidate, count: found.length });
      continue;
    }
    const verdict = proposeConversion(found[0], candidate.target_format);
    const entry = { id: found[0].id, candidate, ...verdict };
    if (verdict.kind === 'auto') plan.auto.push(entry);
    else if (verdict.kind === 'review') plan.review.push(entry);
  }
  return plan;
}
