// The three real blocks from the papers, graded part by part: the printed key scores, every other
// item in the bank does not. This is the check that the format works on the bank as it is written,
// not on a made-up example.

import test from "node:test";
import assert from "node:assert/strict";

import { gradeBankSelection } from "../src/lib/bankSelection.js";
import { resolveQuestionKind, BANK_SELECTION } from "../src/lib/questionKind.js";
import { BLOCKS, rowFor } from "./fixtures/bankBlocks.mjs";

test("every block resolves to the bank kind", () => {
  for (const block of BLOCKS) {
    for (const part of block.parts) {
      assert.equal(resolveQuestionKind(rowFor(block, part)), BANK_SELECTION, `${block.id} ${part.part}`);
    }
  }
});

test("the printed key scores one mark on every part", () => {
  for (const block of BLOCKS) {
    for (const part of block.parts) {
      const row = rowFor(block, part);
      const result = gradeBankSelection(row, part.key);
      assert.equal(result.score, 1, `${block.id} ${part.part} should score`);
      assert.equal(result.isCorrect, true);
    }
  }
});

test("every other item in the bank scores zero on every part", () => {
  for (const block of BLOCKS) {
    for (const part of block.parts) {
      const row = rowFor(block, part);
      const accepted = row.options.accepted ?? [part.key];
      for (const item of block.bank) {
        if (accepted.includes(item.key)) continue;
        assert.equal(gradeBankSelection(row, item.key).score, 0, `${block.id} ${part.part} vs ${item.key}`);
      }
    }
  }
});

test("the paper's own \"zinc or copper\" credits both, and nothing else", () => {
  const block = BLOCKS.find((b) => b.id === "0620_41_on21_q1a");
  const part = block.parts.find((p) => p.part === "(v)");
  const row = rowFor(block, part);
  assert.equal(gradeBankSelection(row, "5").score, 1);
  assert.equal(gradeBankSelection(row, "8").score, 1);
  assert.equal(gradeBankSelection(row, "1").score, 0);
});

test("a two-mark part is not in the fixture, because the format is one mark per part", () => {
  const block = BLOCKS.find((b) => b.id === "0620_41_mj22_q1");
  assert.equal(block.parts.some((p) => p.part === "(c)"), false);
  assert.equal(block.parts.length, 7);
});

test("no answer scores zero and resolves to nothing", () => {
  for (const block of BLOCKS) {
    for (const part of block.parts) {
      const result = gradeBankSelection(rowFor(block, part), null);
      assert.equal(result.score, 0);
      assert.equal(result.resolved, null);
    }
  }
});

test("the totals match what the papers print", () => {
  const parts = BLOCKS.reduce((sum, block) => sum + block.parts.length, 0);
  assert.equal(parts, 31);
  const marks = BLOCKS.reduce(
    (sum, block) => sum + block.parts.reduce((inner, part) => inner + rowFor(block, part).max_marks, 0),
    0
  );
  assert.equal(marks, 31);
});
