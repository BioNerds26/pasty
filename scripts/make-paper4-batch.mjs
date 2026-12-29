// Expand the compact block list into one row per part, and refuse the batch if any row could not be
// marked: an accepted key that is not in the bank, a part worth more than one mark, a duplicate key.
//
//   node scripts/make-paper4-batch.mjs backup/batch1-blocks.json backup/batch1-rows.json

import { readFileSync, writeFileSync } from "node:fs";
import { buildBankSelectionOptions } from "../src/lib/bankAuthoring.js";
import { validateBankSelection } from "../src/lib/bankSelection.js";

const [, , inPath, outPath] = process.argv;
if (!inPath) {
  console.error("usage: make-paper4-batch.mjs blocks.json [rows.json]");
  process.exit(2);
}

const spec = JSON.parse(readFileSync(inPath, "utf8"));
// `variant` in the questions table is the variant NUMBER (1 to 3), not the paper code: the paper is
// 0620/41, and the 4 belongs to `paper`, not to `variant`. A row written with 41 is refused by
// questions_variant_check and takes the whole transaction down with it.
function variantNumber(paperVariant) {
  const digits = String(paperVariant ?? '').replace(/\D/g, '');
  const last = digits ? Number(digits.slice(-1)) : NaN;
  return Number.isInteger(last) && last >= 1 && last <= 3 ? last : null;
}

const rows = [];
const problems = [];

for (const block of spec.blocks) {
  const bank = block.bank.map(([key, text]) => ({ key, text, ...(block.keyLabel === "letter" ? {} : { label: text }) }));
  const bankKeys = new Set(bank.map((item) => item.key));

  for (const [part, stem, key, topic] of block.parts) {
    const accepted = Array.isArray(key) ? key : [key];
    for (const k of accepted) {
      if (!bankKeys.has(k)) {
        problems.push(`${block.source} ${part}: accepted key "${k}" is not in the bank`);
      }
    }
    const options = buildBankSelectionOptions({
      header: block.header,
      items: bank,
      keyLabel: block.keyLabel,
      allowReuse: true,
    });
    options.accepted = accepted;

    const verdict = validateBankSelection(options, { maxMarks: 1 });
    if (!verdict.ok) problems.push(`${block.source} ${part}: ${verdict.error}`);

    rows.push({
      board: "cambridge_0620",
      paper: "paper_4",
      // The database's question_format enum has no value for a rule-marked kind, and a Paper 4
      // row is 'written' there. The kind travels in options.type, which is where the card reads
      // it before it ever looks at format.
      format: "written",
      year: block.year,
      session: block.session,
      variant: variantNumber(block.variant),
      question_number: block.question_number,
      sub_label: part,
      stem: `${part} ${stem}`,
      topic_name: topic,
      correct_option: accepted[0],
      max_marks: 1,
      is_published: true,
      source_code: `0620_${block.variant}_${block.session === "may_jun" ? "mj" : "on"}${String(block.year).slice(2)}_q${block.question_number}${part.replace(/[()]/g, "")}`,
      options,
    });
  }
}

const summary = {
  blocks: spec.blocks.length,
  rows: rows.length,
  marks: rows.reduce((sum, row) => sum + row.max_marks, 0),
  twoKeyParts: rows.filter((row) => row.options.accepted.length > 1).length,
  problems: problems.length,
};

console.log(JSON.stringify(summary, null, 2));
for (const problem of problems) console.log("  !", problem);

if (outPath) writeFileSync(outPath, JSON.stringify({ summary, rows }, null, 1));
if (problems.length) process.exit(1);
