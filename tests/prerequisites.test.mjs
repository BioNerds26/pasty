// tests/prerequisites.test.mjs
// node --test tests/prerequisites.test.mjs
//
// A Paper 6 stem that says "the data in your graph" is fair on the paper, where the graph question
// is a few screens up, and unfair in a practice set built by skill. These tests cover the rule that
// decides when the question has to carry the row it leans on: what counts as a declared
// prerequisite, when it is already in the session, and how it is named.

import test from "node:test";
import assert from "node:assert/strict";

import {
  missingPrerequisites,
  prerequisiteLabel,
  prerequisiteRowsFor,
  prerequisitesByCode,
  requiredRowCodes,
} from "../src/lib/prerequisites.js";

test("a row that declares nothing needs nothing", () => {
  assert.deepEqual(requiredRowCodes({ options: null }), []);
  assert.deepEqual(requiredRowCodes({ options: {} }), []);
  assert.deepEqual(requiredRowCodes({ options: { question_type: "conclusions" } }), []);
  assert.deepEqual(requiredRowCodes({}), []);
  assert.deepEqual(requiredRowCodes(null), []);
});

test("the declared prerequisite is read from options, however the row arrived", () => {
  assert.deepEqual(requiredRowCodes({ options: { requires_row: "0610_s23_63_q2_ai" } }), ["0610_s23_63_q2_ai"]);
  assert.deepEqual(
    requiredRowCodes({ options: '{"requires_row":"0610_w22_63_q3_bi"}' }),
    ["0610_w22_63_q3_bi"],
    "options stored as JSON text"
  );
  assert.deepEqual(requiredRowCodes({ options: { requires_row: "  0610_s23_63_q2_ai  " } }), ["0610_s23_63_q2_ai"]);
  assert.deepEqual(requiredRowCodes({ options: { requires_row: ["a_q1_ai", "b_q2_bi"] } }), ["a_q1_ai", "b_q2_bi"]);
  assert.deepEqual(requiredRowCodes({ options: { requires_row: ["a_q1_ai", "a_q1_ai", ""] } }), ["a_q1_ai"]);
});

test("a blank or unreadable declaration is not a prerequisite", () => {
  assert.deepEqual(requiredRowCodes({ options: { requires_row: "" } }), []);
  assert.deepEqual(requiredRowCodes({ options: { requires_row: "   " } }), []);
  assert.deepEqual(requiredRowCodes({ options: { requires_row: null } }), []);
  assert.deepEqual(requiredRowCodes({ options: { requires_row: 42 } }), []);
  assert.deepEqual(requiredRowCodes({ options: "not json" }), []);
  assert.deepEqual(requiredRowCodes({ options: [{ key: "A" }] }), [], "an MCQ options array is not a declaration");
});

test("a whole paper needs nothing extra: every row it leans on is already in the set", () => {
  const paper = [
    { source_code: "0610_s23_63_q2_ai", options: { question_type: "plot_a_graph" } },
    { source_code: "0610_s23_63_q2_aii", options: { question_type: "conclusions", requires_row: "0610_s23_63_q2_ai" } },
  ];
  assert.deepEqual(missingPrerequisites(paper), []);
});

test("a skill set that leaves the prerequisite out asks for it", () => {
  const conclusionsOnly = [
    { source_code: "0610_s23_63_q2_aii", options: { requires_row: "0610_s23_63_q2_ai" } },
    { source_code: "0610_w22_63_q3_bii", options: { requires_row: "0610_w22_63_q3_bi" } },
  ];
  assert.deepEqual(missingPrerequisites(conclusionsOnly), ["0610_s23_63_q2_ai", "0610_w22_63_q3_bi"]);
});

test("the same prerequisite is asked for once, however many rows lean on it", () => {
  const rows = [
    { source_code: "q2_aii", options: { requires_row: "q2_ai" } },
    { source_code: "q2_aiii", options: { requires_row: "q2_ai" } },
    { source_code: "q2_aiv", options: { requires_row: "q2_ai" } },
  ];
  assert.deepEqual(missingPrerequisites(rows), ["q2_ai"]);
});

test("an empty session asks for nothing", () => {
  assert.deepEqual(missingPrerequisites([]), []);
  assert.deepEqual(missingPrerequisites(null), []);
  assert.deepEqual(missingPrerequisites([{ options: { requires_row: "x" } }]), ["x"], "a row with no code still asks");
});

test("the prerequisite is named the way the paper names it", () => {
  assert.equal(prerequisiteLabel({ question_number: 2, sub_label: "a(i)", source_code: "0610_s23_63_q2_ai" }), "Q2a(i)");
  assert.equal(prerequisiteLabel({ question_number: 3, sub_label: "b(i)" }), "Q3b(i)");
  assert.equal(prerequisiteLabel({ question_number: 4, sub_label: null }), "Q4");
  assert.equal(prerequisiteLabel({ source_code: "0610_w22_63_q3_bi" }), "0610_w22_63_q3_bi", "falls back to the code");
  assert.equal(prerequisiteLabel(null), "");
});

test("rows are keyed by their source code, and a row without one is skipped", () => {
  const byCode = prerequisitesByCode([
    { source_code: "a_q1_ai", stem: "one" },
    { source_code: "b_q2_bi", stem: "two" },
    { source_code: "  ", stem: "no code" },
    { stem: "no code either" },
  ]);
  assert.deepEqual(Object.keys(byCode).sort(), ["a_q1_ai", "b_q2_bi"]);
  assert.equal(byCode.a_q1_ai.stem, "one");
});

test("the map the question screen reads is keyed by the question that leans on the row", () => {
  const questions = [
    { source_code: "q2_ai", options: { question_type: "plot_a_graph" } },
    { source_code: "q2_aii", options: { requires_row: "q2_ai" } },
    { source_code: "q2_aiv", options: { requires_row: "q2_aii" } },
    { source_code: "q2_av", options: {} },
  ];
  const rows = [
    { source_code: "q2_ai", stem: "Table 2.1 ..." },
    { source_code: "q2_aii", stem: "State two conclusions" },
  ];
  const map = prerequisiteRowsFor(questions, rows);
  assert.deepEqual(Object.keys(map).sort(), ["q2_aii", "q2_aiv"]);
  assert.equal(map.q2_aii.stem, "Table 2.1 ...");
  assert.equal(map.q2_aiv.stem, "State two conclusions");
  assert.equal(map.q2_av, undefined, "a question that leans on nothing gets nothing");
});

test("a prerequisite this student cannot read leaves the question without a card", () => {
  const map = prerequisiteRowsFor([{ source_code: "q2_aii", options: { requires_row: "q2_ai" } }], []);
  assert.deepEqual(map, {});
});
