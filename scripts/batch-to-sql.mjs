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
  "-- topic: topic_id comes from _topic_map, filled once below. The row carries a chapter NAME",
  "-- (Metals), and the topics table holds sub-topics (9.1 ...), so the map is where the real id",
  "-- goes. A chapter left null skips its rows: nothing is filed under a guess, nothing fails.",
  "-- READ THIS FIRST: with every map entry still null, this file inserts 0 rows on purpose.",
  "-- format: every row is 'written' (the only value a Paper 4 row has in question_format). The",
  "-- kind is options->>'type', which is what the card reads before it looks at format.",
  "",
  "begin;",
  "",
  "-- The one thing to fill in. Every row below reads its topic_id from here, and a chapter with a",
  "-- null id is skipped instead of being filed under a guessed topic.",
  "create temp table _topic_map (chapter text primary key, topic_id bigint) on commit drop;",
];

const chapters = [...new Set(rows.map((row) => row.topic_name))].sort();
lines.push("insert into _topic_map (chapter, topic_id) values");
lines.push(chapters.map((name) => `  (${q(name)}, null) /* fill in: the sub-topic id for ${name} */`).join(",\n") + ";");
lines.push("");

for (const row of rows) {
  const options = JSON.stringify(row.options).replace(/'/g, "''");
  lines.push(`-- ${row.source_code}  ${row.stem.slice(0, 90)}`);
  lines.push("insert into questions (board, paper, format, topic_id, year, session, variant, question_number, sub_label, source_code, stem, options, correct_option, max_marks, is_published)");
  lines.push("select " + [
    q(row.board),
    q(row.paper),
    q(row.format),
    `(select topic_id from _topic_map where chapter = ${q(row.topic_name)})`,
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
  lines.push(`where exists (select 1 from _topic_map where chapter = ${q(row.topic_name)} and topic_id is not null)`);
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
