// Build the equation batch (complete and balance) from a compact spec, and emit the insert SQL.
//
//   node scripts/make-equation-batch.mjs <spec.json> <rows.json> <out.sql>
//
// Every part is checked before it is written: the printed skeleton plus the mark scheme's own
// answer must grade correct, and a deliberately wrong answer must grade wrong. A part that cannot
// prove both is not written at all.

import { readFileSync, writeFileSync } from "node:fs";

import { gradeBalance, gradeComplete, parseEquation } from "../src/lib/equation.js";

const [, , specPath, rowsPath, sqlPath] = process.argv;
const spec = JSON.parse(readFileSync(specPath, "utf8"));

// `variant` in the questions table is the variant NUMBER (1 to 3), not the paper code: the paper is
// 0620/41, and the 4 belongs to `paper`, not to `variant`. A row written with 41 is refused by
// questions_variant_check and takes the whole transaction down with it.
function variantNumber(paperVariant) {
  const digits = String(paperVariant ?? "").replace(/\D/g, "");
  const last = digits ? Number(digits.slice(-1)) : NaN;
  return Number.isInteger(last) && last >= 1 && last <= 3 ? last : null;
}

const problems = [];
const rows = [];

const asAnswers = (chunks) =>
  chunks.map((chunk) => {
    const text = String(chunk).trim();
    if (/^\d+$/.test(text)) return { coef: Number(text), formula: "" };
    const match = /^(\d+)(.+)$/.exec(text);
    return { coef: match ? Number(match[1]) : 1, formula: match ? match[2] : text };
  });

const blanksIn = (skeleton) =>
  [...(skeleton.left ?? []), ...(skeleton.right ?? [])].filter((item) => item?.given !== true).length;

for (const part of spec.parts) {
  const {
    source,
    session,
    variant,
    year,
    question_number,
    sub_label,
    stem,
    topic,
    skeleton,
    accepted,
    marks,
    mode = "complete",
    requireState = false,
    correct,
    wrong,
  } = part;
  const label = `${source} ${sub_label}`;

  const options = mode === "balance"
    ? { type: "equation", mode: "balance", skeleton, accepted }
    : { type: "equation", mode: "complete", skeleton, accepted };
  if (requireState) options.requireState = true;

  const question = { options, max_marks: marks };

  if (!accepted.length) problems.push(`${label}: no accepted answer`);
  if (!(marks > 0)) problems.push(`${label}: marks must be a whole number above zero`);
  if (!variantNumber(variant)) problems.push(`${label}: variant ${variant} is not 1-3`);

  let right;
  let bad;
  if (mode === "balance") {
    const blanks = blanksIn({ left: skeleton.left ?? [], right: skeleton.right ?? [] });
    for (const vector of accepted) {
      if (!Array.isArray(vector) || vector.length !== blanks) {
        problems.push(`${label}: accepted vector ${JSON.stringify(vector)} does not cover ${blanks} blanks`);
      }
    }
    right = gradeBalance(question, correct);
    bad = gradeBalance(question, wrong);
  } else {
    const blanks = blanksIn(skeleton);
    if (!blanks) problems.push(`${label}: the skeleton prints no blanks, so there is nothing to answer`);
    for (const candidate of accepted) {
      if (!parseEquation(candidate)) problems.push(`${label}: the key does not parse: ${candidate}`);
    }
    right = gradeComplete(question, asAnswers(correct));
    bad = gradeComplete(question, asAnswers(wrong));
  }

  if (!right.isCorrect) {
    problems.push(`${label}: the key does not grade correct through its own skeleton (built "${right.text ?? right.coefficients}")`);
  }
  if (bad.isCorrect) {
    problems.push(`${label}: the wrong answer ${JSON.stringify(wrong)} also grades correct (built "${bad.text ?? bad.coefficients}")`);
  }

  rows.push({
    board: "cambridge_0620",
    paper: "paper_4",
    format: "written",
    year,
    session,
    variant: variantNumber(variant),
    question_number,
    sub_label,
    stem,
    topic_name: topic,
    max_marks: marks,
    is_published: true,
    source_code: `0620_${variant}_${session === "may_jun" ? "mj" : "on"}${String(year).slice(2)}_q${question_number}${sub_label.replace(/[()]/g, "")}`,
    options,
  });
}

const summary = {
  parts: rows.length,
  marks: rows.reduce((sum, row) => sum + row.max_marks, 0),
  complete: rows.filter((row) => row.options.mode === "complete").length,
  balance: rows.filter((row) => row.options.mode === "balance").length,
  withState: rows.filter((row) => row.options.requireState).length,
  coefficientBlanks: rows.reduce(
    (n, row) =>
      n +
      [...(row.options.skeleton.left ?? []), ...(row.options.skeleton.right ?? [])].filter((item) => item?.coefBlank).length,
    0
  ),
  problems: problems.length,
};

console.log(JSON.stringify(summary, null, 2));
for (const problem of problems) console.log("  !", problem);

if (rowsPath) writeFileSync(rowsPath, JSON.stringify({ summary, rows }, null, 1));
if (problems.length) process.exit(1);
if (!sqlPath) process.exit(0);

const q = (value) => `'${String(value).replace(/'/g, "''")}'`;
const lines = [
  "-- Paper 4 equation batch (complete and balance). Generated from the printed papers and their",
  "-- mark schemes. Every part was graded against its own key before it was written here.",
  "--",
  "-- WHAT THIS TOUCHES",
  `--   rows added:   ${summary.parts}`,
  "--   rows changed: none. Every insert is guarded by NOT EXISTS on source_code.",
  "--   rows deleted: none.",
  "--",
  "-- variant: the column holds the variant NUMBER (1-3). The paper code (41, 42) is in source_code.",
  "-- topic: topic_id comes from _topic_map below. Fill each chapter's sub-topic id there; a",
  "-- chapter left null skips its rows instead of being filed under a guess.",
  "-- READ THIS FIRST: with every map entry still null, this file inserts 0 rows on purpose.",
  "",
  "begin;",
  "",
  "create temp table _topic_map (chapter text primary key, topic_id bigint) on commit drop;",
];
const chapters = [...new Set(rows.map((row) => row.topic_name))].sort();
lines.push("insert into _topic_map (chapter, topic_id) values");
lines.push(chapters.map((name) => `  (${q(name)}, null) /* fill in: the sub-topic id for ${name} */`).join(",\n") + ";");
lines.push("");

for (const row of rows) {
  const options = JSON.stringify(row.options).replace(/'/g, "''");
  lines.push(`-- ${row.source_code}  ${row.stem.slice(0, 90)}`);
  lines.push(
    "insert into questions (board, paper, format, topic_id, year, session, variant, question_number, sub_label, source_code, stem, options, correct_option, max_marks, is_published)"
  );
  lines.push(
    "select " +
      [
        q(row.board),
        q(row.paper),
        q(row.format),
        `(select topic_id from _topic_map where chapter = ${q(row.topic_name)})`,
        String(row.year),
        q(row.session),
        String(row.variant),
        String(row.question_number),
        q(row.sub_label),
        q(row.source_code),
        q(row.stem),
        `'${options}'::jsonb`,
        "null",
        String(row.max_marks),
        "true",
      ].join(", ")
  );
  lines.push(`where exists (select 1 from _topic_map where chapter = ${q(row.topic_name)} and topic_id is not null)`);
  lines.push(`and not exists (select 1 from questions where source_code = ${q(row.source_code)});`);
  lines.push("");
}

lines.push("commit;");
lines.push("");
lines.push("-- read back:");
lines.push("-- select source_code, sub_label, max_marks, options->>'mode' as mode from questions where options->>'type' = 'equation' order by source_code;");
lines.push("");
lines.push("-- rollback:");
lines.push(`-- delete from questions where source_code in (${rows.map((row) => q(row.source_code)).join(", ")});`);

writeFileSync(sqlPath, lines.join("\n") + "\n");
console.log(`wrote ${sqlPath}: ${rows.length} inserts`);
