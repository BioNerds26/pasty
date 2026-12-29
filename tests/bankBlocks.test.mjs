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
      for (const item of block.bank) {
        if (item.key === part.key) continue;
        assert.equal(gradeBankSelection(row, item.key).score, 0, `${block.id} ${part.part} vs ${item.key}`);
      }
    }
  }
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
  assert.equal(parts, 17);
  const marks = BLOCKS.reduce(
    (sum, block) => sum + block.parts.reduce((inner, part) => inner + rowFor(block, part).max_marks, 0),
    0
  );
  assert.equal(marks, 17);
});
