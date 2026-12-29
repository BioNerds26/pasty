// Emit the insert SQL for a generated batch. Idempotent on source_code, so running it twice adds
// nothing the second time.
//
//   node scripts/batch-to-sql.mjs backup/batch1-rows.json backup/batch1-insert.sql

import { readFileSync, writeFileSync } from "node:fs";

const [, , inPath, outPath] = process.argv;
const { summary, rows } = JSON.parse(readFileSync(inPath, "utf8"));

// question_format is an enum. A row whose format is not one of its values makes the whole insert
// fail, so it is caught here instead of in the database.
const DB_QUESTION_FORMATS = ["mcq", "written", "tick_table", "matching", "mcq_table", "complete_table", "label_diagram"];
for (const row of rows) {
  if (!DB_QUESTION_FORMATS.includes(row.format)) {
    console.error(`row ${row.source_code}: format "${row.format}" is not a question_format value`);
    process.exit(1);
  }
  if (!row.options || typeof row.options !== "object") {
    console.error(`row ${row.source_code}: no options object, so the card would fall back to a blank shape`);
    process.exit(1);
  }
}

const q = (value) => `'${String(value).replace(/'/g, "''")}'`;

const lines = [
  "-- Paper 4 bank-selection batch, generated from the printed papers and their mark schemes.",
  "--",
  "-- WHAT THIS TOUCHES",
  `--   rows added:   ${summary.rows}`,
  "--   rows changed: none. Every insert is guarded by NOT EXISTS on source_code.",
  "--   rows deleted: none.",
  "--",
  "-- topic: topic_id comes from the chapter title on the row, and each insert is guarded by",
  "-- 'exists (select 1 from topics where title = ...)', so a chapter that is not in the table",
  "-- skips its rows instead of failing the statement or filing them under a guess.",
  "-- format: every row is 'written' (the only value a Paper 4 row has in question_format). The",
  "-- kind is options->>'type', which is what the card reads before it looks at format.",
  "",
  "begin;",
  "",
];

for (const row of rows) {
  const options = JSON.stringify(row.options).replace(/'/g, "''");
  lines.push(`-- ${row.source_code}  ${row.stem.slice(0, 90)}`);
  lines.push("insert into questions (board, paper, format, topic_id, year, session, variant, question_number, sub_label, source_code, stem, options, correct_option, max_marks, is_published)");
  lines.push("select " + [
    q(row.board),
    q(row.paper),
    q(row.format),
    `(select id from topics where board = ${q(row.board)} and title = ${q(row.topic_name)} limit 1)`,
    String(row.year),
    q(row.session),
    q(row.variant),
    String(row.question_number),
    q(row.sub_label),
    q(row.source_code),
    q(row.stem),
    `'${options}'::jsonb`,
    q(row.correct_option),
    String(row.max_marks),
    "true",
  ].join(", "));
  lines.push(`where exists (select 1 from topics where board = ${q(row.board)} and title = ${q(row.topic_name)})`);
  lines.push(`and not exists (select 1 from questions where source_code = ${q(row.source_code)});`);
  lines.push("");
}

lines.push("commit;", "");
lines.push("-- read back:");
lines.push("-- select source_code, sub_label, correct_option, options->'accepted' as accepted, topic_id");
lines.push("--   from questions where source_code like '0620_%' order by source_code;");
lines.push("");
lines.push("-- rollback:");
lines.push(`-- delete from questions where source_code in (${rows.map((r) => q(r.source_code)).join(", ")});`);

writeFileSync(outPath, lines.join("\n") + "\n");
console.log(`wrote ${outPath}: ${rows.length} inserts`);
