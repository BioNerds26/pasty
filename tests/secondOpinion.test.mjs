// A cell the matcher rejects gets a second opinion, and nothing else changes.
//
// Three things are proved here without a network:
//   1. The negation guard: a sentence that denies the point is not accepted, however the words
//      around it are written. An accepted answer that carries the negator itself is exempt.
//   2. A rejection is escalated, never silently dropped: gradeCompleteTable lists every rejected
//      free-text cell, and only free-text cells worth marks.
//   3. One wait per submission: every rejected cell is asked at the same time, the whole table is
//      capped by one budget, and any failure leaves the matcher's verdict exactly as it was.
import test from "node:test";
import assert from "node:assert/strict";
import { gradeCompleteTable, isCellAnswerCorrect, matchCellAnswer, negationBlocks } from "../src/lib/completeTable.js";
import { checkRejectedCells } from "../src/lib/secondOpinion.js";

/* ---------------------------------- 1. the negation guard ---------------------------------- */

const rising = { kind: "short", accepted: ["the rate increases"] };

test("a denied point is not accepted", () => {
  for (const answer of [
    "the rate does not increase",
    "the rate does not increase at all",
    "no increase in the rate",
    "the rate never increases",
    "it is not true that the rate increases",
  ]) {
    assert.equal(isCellAnswerCorrect(rising, answer), false, answer);
  }
});

test("the same point stated plainly is still accepted", () => {
  assert.equal(isCellAnswerCorrect(rising, "the rate increases"), true);
});

test("a sentence around the point is escalated, not silently marked wrong", () => {
  // The matcher compares the whole cell, so extra words are a rejection - and a rejection is
  // exactly what the second opinion exists for.
  const graded = gradeCompleteTable(
    { max_marks: 1, options: { rows: [{ id: "r0", cells: [{ id: "c1", kind: "short", accepted: ["the rate increases"], marks: 1 }] }] } },
    { c1: "the rate increases as temperature rises" }
  );
  assert.deepEqual(graded.secondOpinion.map((c) => c.cellId), ["c1"]);
});

test("the opposite direction is not accepted", () => {
  const higher = { kind: "short", accepted: ["higher"] };
  assert.equal(isCellAnswerCorrect(higher, "lower"), false);
  assert.equal(isCellAnswerCorrect(higher, "it is lower than before"), false);
  assert.equal(isCellAnswerCorrect(higher, "higher"), true);
});

test("an accepted answer that carries the negator itself is exempt", () => {
  const noNucleus = { kind: "short", accepted: ["no nucleus"] };
  assert.equal(isCellAnswerCorrect(noNucleus, "no nucleus"), true);
  // "there is no nucleus" is a rejection for the old reason (extra words), not for a denial:
  // the guard must not block an answer whose own accepted wording carries the negator.
  assert.equal(negationBlocks("no nucleus", "there is no nucleus"), false);
  // and its opposite is still wrong
  assert.equal(isCellAnswerCorrect(noNucleus, "has a nucleus"), false);
});

test("a negator far from the matched term does not block a match", () => {
  // "not" sits outside the four-word window around the term, and the answer is a match.
  const cell = { kind: "short", accepted: ["thermostat"] };
  assert.equal(negationBlocks("thermostat", "a thermostat is what we need here, not a bunsen burner"), false);
  assert.equal(isCellAnswerCorrect(cell, "a thermostat"), true);
});

test("the reported answer still passes", () => {
  const enzyme = { kind: "short", accepted: ["thermostatically controlled water-bath", "insulation", "lid"] };
  assert.equal(isCellAnswerCorrect(enzyme, "thermostat"), true);
  assert.equal(isCellAnswerCorrect(enzyme, "a thermostat"), true);
  assert.equal(isCellAnswerCorrect(enzyme, "the thermostat was not used"), false);
  assert.equal(isCellAnswerCorrect(enzyme, "thermometer"), false);
});

test("matchCellAnswer reports which accepted answer was matched", () => {
  const cell = { kind: "short", accepted: ["lid", "thermostat"] };
  assert.deepEqual(matchCellAnswer(cell, "a thermostat").ok, true);
  assert.equal(matchCellAnswer(cell, "a thermostat").accepted, "thermostat");
  assert.equal(matchCellAnswer(cell, "thermometer").ok, false);
  assert.equal(matchCellAnswer(cell, "no thermostat").ok, false);
});

/* ------------------------------- 2. rejections are escalated ------------------------------- */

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

/* ---------------------------------- 3. one wait per submission ---------------------------------- */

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
