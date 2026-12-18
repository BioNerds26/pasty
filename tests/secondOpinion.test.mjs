// A cell the matcher rejects gets a second opinion, and nothing else changes.
//
// Two things are proved here without a network:
//   1. A rejection is escalated, never silently dropped: gradeCompleteTable lists every rejected
//      free-text cell, and only free-text cells worth marks.
//   2. One wait per submission: every rejected cell is asked at the same time, the whole table is
//      capped by one budget, and any failure leaves the matcher's verdict exactly as it was.
import test from "node:test";
import assert from "node:assert/strict";
import { gradeCompleteTable, isCellAnswerCorrect, samePolarity } from "../src/lib/completeTable.js";
import { checkRejectedCells } from "../src/lib/secondOpinion.js";

/* ------------------------------- 1. rejections are escalated ------------------------------- */

const table = {
  id: "q1",
  max_marks: 3,
  options: {
    columns: ["Answer"],
    rows: [
      {
        id: "row_0",
        cells: [
          { id: "c1", kind: "given", text: "Name the equipment that keeps the temperature at 40 C" },
          { id: "c2", kind: "short", accepted: ["thermostat"], marks: 1 },
          { id: "c3", kind: "short", accepted: ["lid"], marks: 1 },
          { id: "c4", kind: "choice", accepted: ["A"], marks: 1 },
        ],
      },
    ],
  },
};

test("only rejected free-text cells worth marks are escalated", () => {
  const graded = gradeCompleteTable(table, { c2: "a bunsen burner", c3: "lid", c4: "B" });
  const ids = graded.secondOpinion.map((c) => c.cellId);
  assert.deepEqual(ids, ["c2"], "a choice cell is never escalated, and an accepted cell is not either");
  assert.equal(graded.secondOpinion[0].answer, "a bunsen burner");
  assert.equal(graded.secondOpinion[0].marks, 1);
});

test("a blank cell is never escalated", () => {
  const graded = gradeCompleteTable(table, { c3: "lid" });
  assert.equal(graded.secondOpinion.length, 0);
});

test("nothing is escalated when the table is all correct", () => {
  const graded = gradeCompleteTable(table, { c2: "thermostat", c3: "lid", c4: "A" });
  assert.equal(graded.secondOpinion.length, 0);
  assert.equal(graded.isCorrect, true);
});

test("a cell accepted by the second opinion scores, and never more than the cell is worth", () => {
  const before = gradeCompleteTable(table, { c2: "a bunsen burner", c3: "lid", c4: "A" });
  assert.equal(before.score, 2);
  const after = gradeCompleteTable(table, { c2: "a bunsen burner", c3: "lid", c4: "A" }, { secondOpinionAccepted: new Set(["c2"]) });
  assert.equal(after.score, 3, "the cell's one mark is added, not more");
  assert.equal(after.isCorrect, true);
});

/* ---------------------------------- 2. one wait per submission ---------------------------------- */

const cells = ["c1", "c2", "c3", "c4", "c5", "c6"].map((cellId) => ({ cellId, answer: "something", marks: 1 }));

test("every rejected cell is asked at the same time, behind one wait", async () => {
  const started = [];
  const invoke = async (body) => {
    started.push(body.cell_id);
    await new Promise((r) => setTimeout(r, 40));
    return { data: { ok: true, accepted: body.cell_id === "c3" }, error: null };
  };
  const t0 = Date.now();
  const accepted = await checkRejectedCells({ questionId: "q1", cells, budgetMs: 1000, invoke });
  const elapsed = Date.now() - t0;
  assert.equal(started.length, 6, "all six were asked");
  assert.ok(elapsed < 200, `one wait, not six: ${elapsed} ms`);
  assert.deepEqual([...accepted], ["c3"]);
});

test("the budget caps the wait and keeps whatever came back", async () => {
  const invoke = async (body) => {
    if (body.cell_id === "c1") return { data: { ok: true, accepted: true }, error: null };
    await new Promise((r) => setTimeout(r, 5000));
    return { data: { ok: true, accepted: true }, error: null };
  };
  const t0 = Date.now();
  const accepted = await checkRejectedCells({ questionId: "q1", cells, budgetMs: 120, invoke });
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 400, `held for the budget, not for the slow call: ${elapsed} ms`);
  assert.deepEqual([...accepted], ["c1"], "what came back is used, the rest stay wrong");
});

test("a failure changes nothing", async () => {
  const failing = async () => {
    throw new Error("network");
  };
  assert.equal((await checkRejectedCells({ questionId: "q1", cells, budgetMs: 200, invoke: failing })).size, 0);

  const refused = async () => ({ data: { ok: false, code: "not_allowed" }, error: null });
  assert.equal((await checkRejectedCells({ questionId: "q1", cells, budgetMs: 200, invoke: refused })).size, 0);

  const broken = async () => ({ data: null, error: { message: "boom" } });
  assert.equal((await checkRejectedCells({ questionId: "q1", cells, budgetMs: 200, invoke: broken })).size, 0);

  const malformed = async () => ({ data: { ok: true }, error: null });
  assert.equal((await checkRejectedCells({ questionId: "q1", cells, budgetMs: 200, invoke: malformed })).size, 0);
});

test("a blank answer is never sent", async () => {
  let calls = 0;
  const invoke = async () => {
    calls += 1;
    return { data: { ok: true, accepted: true }, error: null };
  };
  const accepted = await checkRejectedCells({
    questionId: "q1",
    cells: [{ cellId: "c9", answer: "   ", marks: 1 }],
    budgetMs: 200,
    invoke,
  });
  assert.equal(calls, 0);
  assert.equal(accepted.size, 0);
});

/* ------------------------- polarity: a denial is not the answer ------------------------- */

const deny = (accepted, answer) => isCellAnswerCorrect({ kind: "short", accepted: [accepted] }, answer);

test("a denial no longer pays for the accepted answer", () => {
  assert.equal(deny("muscle contraction", "not muscles contract"), false, "the stem rule used to pay this");
  assert.equal(deny("generations", "not generation"), false);
  assert.equal(deny("antibiotics", "no antibiotics"), false, "the token set used to ignore the no");
  assert.equal(deny("saturated", "unsaturated"), false, "two edits used to swallow the prefix");
});

test("the answers that must still score, do", () => {
  assert.equal(deny("muscle contraction", "muscle contraction"), true);
  assert.equal(deny("no sugar", "no sugar"), true, "an accepted answer may carry the negator itself");
  assert.equal(deny("thermostat", "a thermostat"), true);
  assert.equal(deny("no antibiotics", "antibiotics"), false, "and the reverse direction is refused too");
});

test("a negation in another clause does not cost the mark", () => {
  assert.equal(deny("thermostatically controlled water-bath", "water bath with a thermostat, not a thermometer"), true, "the not belongs to the thermometer");
  assert.equal(deny("exoskeletons", "the exoskeleton is present, not absent"), true);
  assert.equal(deny("thermostatically controlled water-bath", "no thermostat"), false, "a denial of the matched word still earns nothing");
  assert.equal(deny("exoskeletons", "no exoskeleton"), false);
  assert.equal(deny("generations", "not generation"), false);
  assert.equal(deny("saturated", "unsaturated"), false, "the prefixed form is still refused");
});

test("a one-word cell still needs the whole answer, negation or not", () => {
  // Neither of these ever matched a one-word accepted answer, before the guard or after it: the
  // comparison is whole-answer, so a sentence is not the word. Pinned here so nobody reads the
  // guard as the reason they are refused.
  assert.equal(deny("cellulose", "cellulose, not chitin"), false);
  assert.equal(deny("cellulose", "the cell wall is not the membrane, it is cellulose"), false);
});

test("polarity is a comparison, not a reading of meaning", () => {
  assert.equal(samePolarity("muscle contraction", "muscle contraction"), true);
  assert.equal(samePolarity("not muscles contract", "muscle contraction"), false);
  assert.equal(samePolarity("doesn't increase", "does not increase"), true, "n't reads as not");
});
