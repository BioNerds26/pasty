// tests/questionTypes.test.mjs
// node --test tests/questionTypes.test.mjs
//
// Paper 6 grouped by practical skill. What matters here is that a student sees the twelve skills
// the paper actually examines, that each one is a card with a label a Year 11 understands, that no
// card is invented from a value nobody defined, and that a question is counted under one skill and
// never two - the row carries question_type_also for review, not for a second card.

import test from "node:test";
import assert from "node:assert/strict";

import {
  countByType,
  isPaper6,
  PAPER_6_FAMILIES,
  PAPER_6_TYPES,
  PAPER_6_TYPE_KEYS,
  paper6Families,
  paper6Type,
  paper6TypeLabel,
  parseTypeKeys,
  questionTypeOf,
  typesFilter,
  typesSubtitle,
  typesTitle,
} from "../src/lib/questionTypes.js";

// The twelve live values, copied from the database when the feature was built. A thirteenth value
// arriving in the data must not silently become a card, and a typo in this file must not either.
const LIVE_KEYS = [
  "variables_and_controls",
  "food_tests_reagents_and_safety",
  "measure_and_read_scales",
  "calculate_from_results",
  "draw_a_specimen",
  "describe_results_and_trends",
  "plan_an_investigation",
  "read_from_a_graph_or_table",
  "record_results_in_a_table",
  "plot_a_graph",
  "errors_and_improvements",
  "conclusions",
];

test("the twelve skills are exactly the twelve live question_type values", () => {
  assert.deepEqual([...PAPER_6_TYPE_KEYS].sort(), [...LIVE_KEYS].sort());
  assert.equal(PAPER_6_TYPE_KEYS.length, 12);
  assert.equal(new Set(PAPER_6_TYPE_KEYS).size, 12, "no key appears twice");
});

test("every skill has a plain-English label a student can read", () => {
  const labels = PAPER_6_TYPES.map((type) => type.label);
  assert.equal(new Set(labels).size, labels.length, "two cards never read the same");
  for (const type of PAPER_6_TYPES) {
    assert.ok(type.label.trim().length > 2, `${type.key} has a label`);
    assert.ok(!type.label.includes("_"), `${type.key}'s label is not the internal name`);
    assert.notEqual(type.label, type.key);
    assert.match(type.label, /^[A-Z]/, `${type.key}'s label starts with a capital`);
  }
});

test("no two cards start with the same word, so a label can be recognised at a glance", () => {
  const first = PAPER_6_TYPES.map((type) => type.label.split(" ")[0]);
  assert.equal(new Set(first).size, first.length);
});

test("each skill sits in exactly one family, and every family has at least one skill", () => {
  const familyKeys = PAPER_6_FAMILIES.map((family) => family.key);
  assert.equal(new Set(familyKeys).size, familyKeys.length);
  for (const type of PAPER_6_TYPES) {
    assert.ok(familyKeys.includes(type.family), `${type.key} names a family that exists`);
  }
  for (const key of familyKeys) {
    assert.ok(
      PAPER_6_TYPES.some((type) => type.family === key),
      `${key} holds at least one skill`
    );
  }
});

test("the page draws all twelve skills, in order, with a count on each", () => {
  const families = paper6Families();
  const drawn = families.flatMap((family) => family.types.map((type) => type.key));
  assert.deepEqual(drawn, PAPER_6_TYPE_KEYS);
  assert.equal(drawn.length, 12);
  for (const family of families) {
    for (const type of family.types) assert.equal(type.count, 0, "a skill with nothing yet counts 0");
  }
});

test("a family keeps its skills in the order the paper is worked through", () => {
  const plan = paper6Families().find((family) => family.key === "plan");
  assert.deepEqual(
    plan.types.map((type) => type.key),
    ["plan_an_investigation", "variables_and_controls"]
  );
});

test("countByType counts each row under its own skill", () => {
  const rows = [
    { options: { question_type: "draw_a_specimen" } },
    { options: { question_type: "draw_a_specimen" } },
    { options: { question_type: "plot_a_graph" } },
    { question_type: "conclusions" }, // selected flat with options->>question_type
    { options: JSON.stringify({ question_type: "conclusions" }) }, // stored as text
  ];
  const { counts, unknown } = countByType(rows);
  assert.equal(counts.draw_a_specimen, 2);
  assert.equal(counts.plot_a_graph, 1);
  assert.equal(counts.conclusions, 2);
  assert.equal(unknown, 0);
  assert.equal(Object.keys(counts).length, 12, "all twelve keys are always present");
});

test("question_type_also never gives a question a second card", () => {
  const rows = [
    { options: { question_type: "draw_a_specimen", question_type_also: "calculate_from_results,conclusions" } },
    { options: { question_type: "draw_a_specimen", question_type_also: "" } },
  ];
  const { counts } = countByType(rows);
  assert.equal(counts.draw_a_specimen, 2);
  assert.equal(counts.calculate_from_results, 0);
  assert.equal(counts.conclusions, 0);
});

test("a row with no type, or a type nobody defined, is counted apart and never drawn", () => {
  const rows = [
    { options: null },
    { options: { note: "no type here" } },
    { options: { question_type: "write_a_poem" } },
    { options: { question_type: "" } },
    { options: { question_type: "conclusions" } },
  ];
  const { counts, unknown } = countByType(rows);
  assert.equal(unknown, 4);
  assert.equal(counts.conclusions, 1);
  const drawn = paper6Families(counts).flatMap((family) => family.types.map((type) => type.key));
  assert.deepEqual(drawn, PAPER_6_TYPE_KEYS, "still exactly the twelve");
  assert.ok(!drawn.includes("write_a_poem"));
});

test("questionTypeOf reads the shapes a row can arrive in", () => {
  assert.equal(questionTypeOf({ options: { question_type: "plot_a_graph" } }), "plot_a_graph");
  assert.equal(questionTypeOf({ options: { question_type: " plot_a_graph " } }), "plot_a_graph");
  assert.equal(questionTypeOf({ options: '{"question_type":"conclusions"}' }), "conclusions");
  assert.equal(questionTypeOf({ question_type: "conclusions" }), "conclusions");
  assert.equal(questionTypeOf({ options: [{ key: "A", text: "1" }] }), "", "an MCQ options array is not a type");
  assert.equal(questionTypeOf({ options: "not json" }), "");
  assert.equal(questionTypeOf(null), "");
  assert.equal(questionTypeOf(undefined), "");
});

test("a link can be edited by hand: unknown or repeated skills are dropped, not trusted", () => {
  assert.deepEqual(parseTypeKeys("draw_a_specimen"), ["draw_a_specimen"]);
  assert.deepEqual(parseTypeKeys(" draw_a_specimen , conclusions "), ["draw_a_specimen", "conclusions"]);
  assert.deepEqual(parseTypeKeys("draw_a_specimen,draw_a_specimen"), ["draw_a_specimen"]);
  assert.deepEqual(parseTypeKeys("draw_a_specimen,drop_table,conclusions"), ["draw_a_specimen", "conclusions"]);
  assert.deepEqual(parseTypeKeys(""), []);
  assert.deepEqual(parseTypeKeys(null), []);
  assert.deepEqual(parseTypeKeys(",,,"), []);
});

test("the session heading names the skill, and counts a mix", () => {
  assert.equal(typesTitle(["draw_a_specimen"]), "Drawing a specimen");
  assert.equal(typesTitle(["draw_a_specimen", "plot_a_graph"]), "2 skills mixed");
  assert.equal(typesTitle([]), "");
  assert.equal(typesSubtitle(["draw_a_specimen"]), "");
  assert.equal(typesSubtitle(["draw_a_specimen", "plot_a_graph"]), "Drawing a specimen · Plotting a graph");
});

test("the query filter is one OR per skill, on the json path", () => {
  assert.equal(typesFilter(["draw_a_specimen"]), "options->>question_type.eq.draw_a_specimen");
  assert.equal(
    typesFilter(["draw_a_specimen", "plot_a_graph"]),
    "options->>question_type.eq.draw_a_specimen,options->>question_type.eq.plot_a_graph"
  );
});

test("lookups answer for a skill, and only for a skill", () => {
  assert.equal(paper6Type("draw_a_specimen").label, "Drawing a specimen");
  assert.equal(paper6Type("drop_table"), null);
  assert.equal(paper6TypeLabel("nonsense"), "");
});

test("Paper 6 is Cambridge only, and Classified only", () => {
  assert.equal(isPaper6("cambridge_0610", "paper_6"), true);
  assert.equal(isPaper6("cambridge_0610", "paper_4"), false);
  assert.equal(isPaper6("cambridge_0610", ""), false);
  assert.equal(isPaper6("edexcel_4bi1", "paper_6"), false);
  assert.equal(isPaper6(null, "paper_6"), false);
});
