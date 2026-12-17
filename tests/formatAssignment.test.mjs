// tests/formatAssignment.test.mjs
// node --test tests/formatAssignment.test.mjs
//
// Covers three things main asked for before 13:45:
//   1. the import coercion matrix (which format a row gets, by paper)
//   2. the payload checks that stop a row being saved where full marks are unreachable
//   3. the format suggester, against rows labelled by hand from published 0610 papers

import test from "node:test";
import assert from "node:assert/strict";

import {
  IMPORT_HONOURED_FORMATS,
  IMPORT_UNSUPPORTED_FORMATS,
  importFormatError,
  WRITTEN_PAPER_FORMATS,
  defaultFormatForPaper,
  formatOptionsForPaper,
  isMcqPaper,
  isWrittenPaper,
  nextFormatForPaper,
  normalizeFormatName,
  parseFormatOptions,
  resolveImportFormat,
  validateFormatOptions,
} from "../src/lib/writtenFormats.js";
import { suggestFormat } from "../src/lib/formatSuggester.js";
import { structuredFormatOptions } from "../src/lib/formatPayload.js";

/* ------------------------------ import coercion matrix ------------------------------ */

test("MCQ papers stay MCQ whatever the row says", () => {
  for (const stray of ["", "written", "numeric", "distinct_answers", "comparison", "tick_table", "nonsense"]) {
    assert.equal(resolveImportFormat("paper_1", stray), "mcq", `paper_1 with ${JSON.stringify(stray)}`);
    assert.equal(resolveImportFormat("paper_2", stray), "mcq", `paper_2 with ${JSON.stringify(stray)}`);
  }
});

test("written papers honour each format the importer can fill", () => {
  for (const f of IMPORT_HONOURED_FORMATS) {
    assert.equal(resolveImportFormat("paper_4", f), f, `paper_4 with ${f}`);
    assert.equal(resolveImportFormat("paper_3", f), f, `paper_3 with ${f}`);
    assert.equal(resolveImportFormat("paper_6", f), f, `paper_6 with ${f}`);
  }
});

test("written papers accept the formats however they are spelled", () => {
  assert.equal(resolveImportFormat("paper_4", "Numeric"), "numeric");
  assert.equal(resolveImportFormat("paper_4", "distinct-answers"), "distinct_answers");
  assert.equal(resolveImportFormat("paper_4", "Distinct Answers"), "distinct_answers");
  assert.equal(resolveImportFormat("paper_4", "Comparison"), "comparison");
  assert.equal(resolveImportFormat("paper_4", "COMPARISON PAIRS"), "comparison");
});

test("a written paper falls back to written only when the format is missing or unknown", () => {
  assert.equal(resolveImportFormat("paper_4", ""), "written");
  assert.equal(resolveImportFormat("paper_4", null), "written");
  assert.equal(resolveImportFormat("paper_4", "wat"), "written");
  assert.equal(resolveImportFormat("paper_4", "mcq"), "written", "a Paper 4 row cannot become multiple choice");
  assert.equal(resolveImportFormat("paper_4", "mcq_table"), "written");
});

test("formats the importer cannot fill are not silently honoured", () => {
  // bulk.js cannot build a tick table, a matching set or a complete table from a row today.
  for (const f of ["tick_table", "matching", "complete_table"]) {
    assert.equal(resolveImportFormat("paper_4", f), "written", `${f} would have saved a row with no table or lines`);
  }
});

test("other boards keep their own rule", () => {
  assert.equal(resolveImportFormat("paper_1b", "numeric"), null);
  assert.equal(resolveImportFormat("paper_2b", "written"), null);
});

test("normalizeFormatName", () => {
  assert.equal(normalizeFormatName("Distinct Answers"), "distinct_answers");
  assert.equal(normalizeFormatName("tick-table"), "tick_table");
  assert.equal(normalizeFormatName(""), "");
  assert.equal(normalizeFormatName("banana"), "");
});

/* ------------------------------ the admin form ------------------------------ */

test("paper predicates", () => {
  assert.equal(isMcqPaper("paper_1"), true);
  assert.equal(isMcqPaper("paper_4"), false);
  assert.equal(isWrittenPaper("paper_6"), true);
  assert.equal(isWrittenPaper("paper_1b"), false);
  assert.equal(defaultFormatForPaper("paper_2"), "mcq");
  assert.equal(defaultFormatForPaper("paper_4"), "written");
});

test("the type select offers the three new formats on a written paper and nothing on an MCQ paper", () => {
  const written = formatOptionsForPaper("paper_4");
  for (const f of ["written", "tick_table", "matching", "complete_table", "distinct_answers", "numeric", "comparison"]) {
    assert.ok(written.includes(f), `paper_4 offers ${f}`);
  }
  assert.deepEqual(formatOptionsForPaper("paper_2"), []);
  assert.ok(formatOptionsForPaper("paper_1b").includes("mcq"), "Edexcel keeps its own list");
});

test("changing the paper never drops a chosen format by accident", () => {
  assert.equal(nextFormatForPaper("paper_4", "numeric"), "numeric", "written to written keeps the choice");
  assert.equal(nextFormatForPaper("paper_3", "comparison"), "comparison");
  assert.equal(nextFormatForPaper("paper_1", "numeric"), "mcq", "an MCQ paper forces mcq");
  assert.equal(nextFormatForPaper("paper_4", "mcq"), "written", "mcq is not valid on a written paper");
  assert.equal(nextFormatForPaper("paper_1b", "tick_table"), "tick_table");
});

test("WRITTEN_PAPER_FORMATS covers everything the select offers", () => {
  assert.deepEqual(WRITTEN_PAPER_FORMATS, formatOptionsForPaper("paper_3"));
});

/* ------------------------------ payload checks ------------------------------ */

test("parseFormatOptions rejects empty and malformed settings", () => {
  assert.ok(parseFormatOptions("").error);
  assert.ok(parseFormatOptions("{oops}").error);
  assert.ok(parseFormatOptions("[1,2]").error);
  assert.deepEqual(parseFormatOptions('{"value":1150}').value, { value: 1150 });
});

test("distinct_answers: items need accepted lists, and the boxes must reach max_marks", () => {
  const good = validateFormatOptions(
    "distinct_answers",
    { items: [{ accepted: ["birds"] }, { accepted: ["mammals"] }], slots: 2 },
    { maxMarks: 2 }
  );
  assert.equal(good.ok, true);
  assert.equal(good.value.items[0].displayAnswer, "birds");

  assert.equal(validateFormatOptions("distinct_answers", {}, { maxMarks: 2 }).ok, false);
  assert.equal(
    validateFormatOptions("distinct_answers", { items: [{ accepted: [] }] }, { maxMarks: 1 }).ok,
    false
  );
  const tooFewBoxes = validateFormatOptions(
    "distinct_answers",
    { items: [{ accepted: ["a"] }, { accepted: ["b"] }, { accepted: ["c"] }], slots: 2 },
    { maxMarks: 3 }
  );
  assert.equal(tooFewBoxes.ok, false, "2 boxes for 3 marks can never reach full marks");
});

test("numeric: the marks must add up to max_marks", () => {
  const good = validateFormatOptions(
    "numeric",
    { value: 1150, unit: "%", valueMarks: 2, unitMarks: 0, workingMarks: 0 },
    { maxMarks: 2 }
  );
  assert.equal(good.ok, true);
  assert.equal(good.value.value, 1150);

  const mismatch = validateFormatOptions(
    "numeric",
    { value: 1150, valueMarks: 2, unitMarks: 0, workingMarks: 1 },
    { maxMarks: 2 }
  );
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.error, /must equal max_marks 2/);

  assert.equal(validateFormatOptions("numeric", { value: "abc" }, { maxMarks: 1 }).ok, false);
  assert.equal(
    validateFormatOptions("numeric", { value: 5, unitMarks: 1 }, { maxMarks: 2 }).ok,
    false,
    "a unit mark needs a unit to check"
  );
});

test("comparison: pair items need both sides, and the caps must reach max_marks", () => {
  const good = validateFormatOptions(
    "comparison",
    {
      groups: [
        { id: "s", mode: "single", cap: 2, items: [{ accepted: ["both have a heart"] }] },
        { id: "d", mode: "pair", cap: 2, items: [{ left: ["single"], right: ["double"] }] },
      ],
    },
    { maxMarks: 4 }
  );
  assert.equal(good.ok, true);

  assert.equal(
    validateFormatOptions("comparison", { groups: [{ mode: "pair", items: [{ left: ["x"] }] }] }, { maxMarks: 1 }).ok,
    false
  );
  const capsTooLow = validateFormatOptions(
    "comparison",
    { groups: [{ mode: "single", cap: 2, items: [{ accepted: ["a"] }] }] },
    { maxMarks: 4 }
  );
  assert.equal(capsTooLow.ok, false);
});

/* ------------------------------ suggester ------------------------------ */

// Labelled by hand from published 0610 papers. "written" means: do not propose a new format.
const CASES = [
  {
    id: "0610/31 M/J 2026 1(d)",
    stem: "State the names of two vertebrate groups, other than amphibians and reptiles.",
    markScheme: "any two from:\nbirds ;\nmammals ;\nfish ;",
    expect: "distinct_answers",
  },
  {
    id: "0610/41 M/J 2024 1(a)",
    stem: "State two visible features that distinguish the fish in Fig. 1.1 from the amphibian in Fig. 1.2.",
    markScheme:
      "any two from:\n(fish has) fins / no legs / no limbs ;\nscales / scaly skin ;\noperculum ;\ndeeper body / larger ratio of depth to length ;",
    expect: "distinct_answers",
  },
  {
    id: "0610/31 M/J 2026 2(c)(i)",
    stem: "State the names of two types of cell that water passes through in the root.",
    markScheme: "any two from:\n(root) hair (cell) / epidermal ;\n(root) cortex (cell) ;\nAVP ;",
    expect: "written",
  },
  {
    id: "0610/31 M/J 2026 8(b)(ii)",
    stem: "Calculate the percentage increase in the population size of Arabian oryx between 1980 and 2000 in Table 8.1.",
    markScheme:
      "1150 (%) ;;\nMP1 correct selection of data and calculation of change in number of individuals i.e. 250 \u2013 20 = 230\nMP2 correct calculation of the percentage increase i.e. (230 \u00f7 20) \u00d7 100 = 1150\n1150 with no working = 2 marks",
    expect: "numeric",
  },
  {
    id: "0610/41 M/J 2024 6(a)(i)",
    stem: "Calculate the percentage change in the number of cases of polio between 1950 and 1970.",
    markScheme:
      "\u2013 64 (%) / 64 (%) decrease ;;;\nMP1 selection of values from the graph\nMP2 correct calculation to any number of sig figs and negative value indicated\nMP3 correct rounding to two significant figures",
    expect: "written",
  },
  {
    id: "0610/41 M/J 2024 1(c)",
    stem: "Describe the similarities and the differences between the circulatory systems of the fish and the amphibian in Fig. 1.3 and Fig. 1.4.",
    markScheme:
      "total of four from:\nsimilarities to max 3:\n1 both have, heart / blood vessels / capillaries / arteries / veins ;\ndifferences to max 3:\n6 fish have capillaries in gills and amphibians have capillaries in lung and skin ;\n7 fish have a single circulatory system and amphibians have a (incomplete) double circulatory system ;",
    expect: "comparison",
  },
  {
    id: "0610/41 M/J 2024 1(b)",
    stem: "Fish, amphibians and mammals are all vertebrate groups. State the name of one other vertebrate group.",
    markScheme: "reptiles / birds ;",
    expect: "written",
  },
  {
    id: "0610/41 M/J 2024 5(c)",
    stem: "Suggest how the structure of the lower surface differs from the upper surface of the leaf used.",
    markScheme: "more stomata on the lower surface / lower surface has a thinner cuticle ; ora",
    expect: "written",
  },
  {
    id: "0610/31 M/J 2026 2(b)(ii)",
    stem: "State the names of the processes that occur during transpiration at X and Y in Figure 2.2.",
    markScheme: "X \u2013 evaporation ;\nY \u2013 diffusion ;",
    expect: "written",
  },
  {
    id: "0610/31 M/J 2026 1(b) (existing tick_table, out of scope)",
    stem: "Table 1.1 shows some features of amphibians and reptiles. Complete Table 1.1 by placing ticks in the boxes to show whether each feature is typical of amphibians or reptiles or both.",
    markScheme: "one mark for each correct row",
    expect: "written",
  },
];

test("suggester agrees with the hand-labelled rows", () => {
  const rows = CASES.map((c) => {
    const got = suggestFormat({ stem: c.stem, markScheme: c.markScheme, maxMarks: 2 });
    return { ...c, got };
  });

  for (const r of rows) {
    assert.equal(r.got.format, r.expect, `${r.id}: expected ${r.expect}, got ${r.got.format} (${r.got.reason})`);
  }

  const total = rows.length;
  const correct = rows.filter((r) => r.got.format === r.expect).length;
  const lowConfidence = rows.filter((r) => r.got.confidence !== "high").length;
  const byExpect = {};
  for (const r of rows) {
    byExpect[r.expect] = byExpect[r.expect] ?? { total: 0, right: 0 };
    byExpect[r.expect].total += 1;
    if (r.got.format === r.expect) byExpect[r.expect].right += 1;
  }
  console.log("\nformat suggester, hand-labelled rows");
  console.log(`  overall ${correct}/${total} exact, ${lowConfidence} returned low confidence`);
  for (const [format, v] of Object.entries(byExpect)) {
    console.log(`  ${format}: ${v.right}/${v.total}`);
  }
  for (const r of rows) {
    console.log(`  ${r.got.format === r.expect ? "ok  " : "MISS"} ${r.id} -> ${r.got.format} (${r.got.confidence})`);
  }
});

test("suggester never proposes a format from an open mark scheme", () => {
  const r = suggestFormat({
    stem: "State two ways the leaf is adapted for photosynthesis.",
    markScheme: "any two from:\nlarge surface area ;\nthin ;\nAVP ;",
  });
  assert.equal(r.format, "written");
  assert.equal(r.confidence, "low");
});

test("suggester stays out of the way when there is no evidence", () => {
  const r = suggestFormat({ stem: "Describe how the villus is adapted for absorption.", markScheme: "" });
  assert.equal(r.format, "written");
});


/* ------------------------------ refusing the silent downgrade ------------------------------ */

test("a row that names a format the importer cannot build is refused, not downgraded", () => {
  for (const f of IMPORT_UNSUPPORTED_FORMATS) {
    const message = importFormatError("paper_4", f);
    assert.ok(message, `paper_4 with ${f} must be refused`);
    assert.match(message, new RegExp(`"${f}"`), "the message names the format");
    assert.match(message, /admin form/, "the message says what to do instead");
  }
});

test("a missing or unrecognised format is still not an error", () => {
  assert.equal(importFormatError("paper_4", ""), "");
  assert.equal(importFormatError("paper_4", null), "");
  assert.equal(importFormatError("paper_4", "wat"), "");
  assert.equal(importFormatError("paper_4", "written"), "");
  assert.equal(importFormatError("paper_4", "numeric"), "");
});

test("MCQ papers and other boards are not affected by the refusal", () => {
  assert.equal(importFormatError("paper_2", "tick_table"), "", "an MCQ paper already ignores the row");
  assert.equal(importFormatError("paper_1b", "tick_table"), "", "Edexcel keeps its own rule");
});

test("the refusal covers every format the importer cannot fill", () => {
  assert.deepEqual(
    [...IMPORT_UNSUPPORTED_FORMATS].sort(),
    ["complete_table", "matching", "mcq", "mcq_table", "tick_table"]
  );
});

/* ------------------------------ the save path ------------------------------ */

test("structuredFormatOptions builds the object that is saved", () => {
  const numeric = structuredFormatOptions(
    "numeric",
    '{"value":1150,"unit":"%","unitAccepted":["%","percent"],"valueMarks":2,"unitMarks":0}',
    { maxMarks: 2 }
  );
  assert.equal(numeric.error, undefined);
  assert.equal(numeric.options.type, "numeric");
  assert.equal(numeric.options.value, 1150);
  assert.equal(numeric.options.valueMarks, 2);

  const distinct = structuredFormatOptions(
    "distinct_answers",
    '{"items":[{"accepted":["birds"]},{"accepted":["mammals"]},{"accepted":["fish"]}]}',
    { maxMarks: 2 }
  );
  assert.equal(distinct.error, undefined);
  assert.equal(distinct.options.slots, 2, "slots default to max_marks");
  assert.equal(distinct.options.items.length, 3);
  assert.equal(distinct.options.items[0].displayAnswer, "birds");

  const comparison = structuredFormatOptions(
    "comparison",
    JSON.stringify({
      leftLabel: "fish",
      rightLabel: "amphibian",
      groups: [{ id: "d", mode: "pair", cap: 2, items: [{ left: ["single"], right: ["double"] }] }],
    }),
    { maxMarks: 2 }
  );
  assert.equal(comparison.error, undefined);
  assert.equal(comparison.options.groups[0].mode, "pair");
});

test("structuredFormatOptions refuses what the payload would have to reject later", () => {
  assert.match(structuredFormatOptions("numeric", "", { maxMarks: 2 }).error, /JSON/);
  assert.match(structuredFormatOptions("numeric", "{oops}", { maxMarks: 2 }).error, /JSON/);
  assert.match(
    structuredFormatOptions("numeric", '{"value":1150,"valueMarks":2,"workingMarks":1}', { maxMarks: 2 }).error,
    /max_marks 2/
  );
  assert.match(
    structuredFormatOptions("distinct_answers", '{"items":[{"accepted":["a"]}],"slots":1}', { maxMarks: 2 }).error,
    /only 1 boxes/
  );
  assert.match(
    structuredFormatOptions("comparison", '{"groups":[]}', { maxMarks: 2 }).error,
    /at least one group/
  );
  assert.match(structuredFormatOptions("wat", "{}", { maxMarks: 1 }).error, /Unknown format/);
});

test("a saved row round-trips through its own JSON", () => {
  const first = structuredFormatOptions(
    "numeric",
    '{"value":24,"unit":"cm3","unitAccepted":["cm3","cm\u00b3"],"valueMarks":1,"unitMarks":1}',
    { maxMarks: 2 }
  );
  assert.equal(first.error, undefined);
  const again = structuredFormatOptions("numeric", JSON.stringify(first.options), { maxMarks: 2 });
  assert.equal(again.error, undefined);
  assert.deepEqual(again.options, first.options);
});

/* ------------------------------ complete_table ------------------------------ */

// The shape an admin pastes for a table question, and the shape that is saved.
const COMPLETE_TABLE_JSON = JSON.stringify({
  columns: ["test-tube", "observation"],
  rows: [
    {
      id: "row_0",
      cells: [
        { id: "r0_c0", kind: "given", text: "P" },
        { id: "r0_c1", kind: "short", marks: 1, accepted: ["purple"], displayAnswer: "purple" },
      ],
    },
    {
      id: "row_1",
      cells: [
        { id: "r1_c0", kind: "given", text: "R" },
        { id: "r1_c1", kind: "short", marks: 1, accepted: ["blue"], displayAnswer: "blue" },
      ],
    },
  ],
});

test("complete_table: the save path reads the admin's JSON into the table that is scored", () => {
  const built = structuredFormatOptions("complete_table", COMPLETE_TABLE_JSON, { maxMarks: 2 });
  assert.equal(built.error, undefined);
  assert.equal(built.options.type, "complete_table");
  assert.deepEqual(built.options.columns, ["test-tube", "observation"]);
  assert.equal(built.options.rows.length, 2);
  assert.equal(built.options.rows[0].cells[1].accepted[0], "purple");
  assert.equal(built.options.rows[0].cells[0].kind, "given");
  assert.equal(built.options.groups, undefined, "an ungrouped table saves no groups key");
});

test("complete_table: a saved table round-trips through the form's JSON box", () => {
  const first = structuredFormatOptions("complete_table", COMPLETE_TABLE_JSON, { maxMarks: 2 });
  assert.equal(first.error, undefined);
  const again = structuredFormatOptions("complete_table", JSON.stringify(first.options), { maxMarks: 2 });
  assert.equal(again.error, undefined);
  assert.deepEqual(again.options, first.options);
});

test("complete_table: a band table the row declares survives the form", () => {
  // Three published rows print a banded scheme; opening one in the admin form must not drop it.
  const withBands = JSON.parse(COMPLETE_TABLE_JSON);
  withBands.thresholds = [
    { min: 2, marks: 2 },
    { min: 1, marks: 1 },
  ];
  const built = structuredFormatOptions("complete_table", JSON.stringify(withBands), { maxMarks: 2 });
  assert.equal(built.error, undefined);
  assert.deepEqual(built.options.thresholds, withBands.thresholds);

  const again = structuredFormatOptions("complete_table", JSON.stringify(built.options), { maxMarks: 2 });
  assert.deepEqual(again.options.thresholds, withBands.thresholds, "and it survives a second round trip");

  const plain = structuredFormatOptions("complete_table", COMPLETE_TABLE_JSON, { maxMarks: 2 });
  assert.equal(plain.options.thresholds, undefined, "a table with no bands saves no bands key");
});

test("complete_table: the reader refuses a table a student could not answer", () => {
  const bad = (obj, maxMarks = 2) => structuredFormatOptions("complete_table", JSON.stringify(obj), { maxMarks }).error;

  assert.match(bad({ rows: [] }), /columns/);
  assert.match(
    bad({ columns: ["a", "b"], rows: [{ cells: [{ id: "c1", kind: "short", accepted: ["x"] }] }] }),
    /1 cell but the table has 2 columns/
  );
  assert.match(
    bad({ columns: ["a"], rows: [{ cells: [{ id: "c1", kind: "short", accepted: [] }] }] }),
    /no accepted answer/
  );
  assert.match(
    bad({ columns: ["a"], rows: [{ cells: [{ id: "c1", kind: "shortt", accepted: ["x"] }] }] }),
    /kind must be/
  );
  assert.match(
    bad({ columns: ["a"], rows: [{ cells: [{ id: "c1", kind: "given", text: "x" }] }] }),
    /nothing for the student to fill in/
  );
  assert.match(
    bad({ columns: ["a"], rows: [{ cells: [{ id: "c1", kind: "choice", accepted: ["x"] }] }] }),
    /nothing to choose from/
  );
  assert.match(
    bad({
      columns: ["a"],
      rows: [{ cells: [{ id: "c1", kind: "short", accepted: ["x"] }] }],
      groups: [{ id: "g1", cells: ["nope"], marks: 2 }],
    }),
    /not a fill-in cell/
  );
  assert.match(
    bad({ columns: ["a"], rows: [{ cells: [{ id: "c1", kind: "short", marks: 1, accepted: ["x"] }] }] }, 3),
    /could never reach full marks/
  );
  assert.match(bad({ columns: ["a", "b"], rows: [{ cells: [{ id: "c1", kind: "short", accepted: ["x"] }, { id: "c1", kind: "short", accepted: ["y"] }] }] }), /used twice/);
});
