// tests/openSetPoints.test.mjs
// node --test tests/openSetPoints.test.mjs
//
// A printed placeholder is not an answer. Stored as an ordinary point it becomes a tick box worth
// a mark, so a student reaches full marks with nothing right. These are behaviour tests: the row is
// imported through the real import path, then scored the way the app scores it.

import test from "node:test";
import assert from "node:assert/strict";
import {
  parsePoints,
  markSchemePlan,
  scoreTickedPoints,
  canTickPoint,
  isOpenSetPoint,
} from "../src/lib/markScheme.js";
import { markOpenSetLines } from "../src/lib/markScheme.js";

// What the bulk import does with a row's mark_scheme_points cell: split it, mark the placeholders,
// then write the block back as text that parsePoints reads on save. bulk.js itself cannot be
// imported by the node test runner (the lib uses extensionless imports that only the bundler
// resolves), so the mapping function it calls is driven here directly.
const importRow = (points) => markOpenSetLines(points).join("\n");

test("the classifier knows the printed placeholders and leaves real answers alone", () => {
  for (const line of [
    "AVP",
    "AVP e.g. obesity",
    "any one of: A / B / C",
    "any other valid point",
    "any appropriate answer",
  ]) {
    assert.equal(isOpenSetPoint(line), true, line);
  }
  for (const line of ["birds", "mammals", "controls what enters and leaves the cell", "a cell wall"]) {
    assert.equal(isOpenSetPoint(line), false, line);
  }
});

test("the admin box lands a typed placeholder as an open-set point", () => {
  const points = parsePoints("birds\nAVP e.g. obesity\nany one of: A / B / C\n[[avp]] any other valid point");
  assert.deepEqual(points[0], "birds");
  assert.deepEqual(points[1], { text: "AVP e.g. obesity", avp: true });
  assert.deepEqual(points[2], { text: "any one of: A / B / C", avp: true });
  assert.deepEqual(points[3], { text: "any other valid point", avp: true });
});

test("a bare AVP already stored as plain text cannot be ticked either", () => {
  const plan = markSchemePlan({ max_marks: 1, mark_scheme_points: ["AVP", "AVP e.g. obesity"] });
  assert.deepEqual(plan.points.map((p) => p.avp), [true, true]);
  assert.equal(canTickPoint(plan, [], 0), false);
  assert.equal(scoreTickedPoints({ max_marks: 1, mark_scheme_points: ["AVP"] }, [0]).score, 0);
});

test("imported row: a wrong answer no longer reaches the max, a correct one still does", () => {
  const imported = {
    max_marks: 2,
    mark_scheme_points: parsePoints(importRow(["birds", "mammals", "AVP e.g. obesity", "any one of: A / B / C"])),
  };
  const plan = markSchemePlan(imported);
  assert.equal(plan.points.length, 4);
  assert.deepEqual(plan.points.map((p) => Boolean(p.avp)), [false, false, true, true]);

  // The wrong answer ticks the two placeholders and nothing else.
  const placeholders = plan.points.map((p, i) => (p.avp ? i : -1)).filter((i) => i >= 0);
  assert.equal(scoreTickedPoints(imported, placeholders).score, 0, "placeholders pay nothing");
  assert.equal(plan.cap, 2);
  for (const i of placeholders) assert.equal(canTickPoint(plan, [], i), false, `point ${i} cannot be ticked`);

  // The correct answer ticks the two real points and reaches the max.
  assert.equal(scoreTickedPoints(imported, [0, 1]).score, 2);
});

test("the import writes the marker into the stored text", () => {
  const text = importRow(["birds", "AVP e.g. obesity", "any one of: A / B / C"]);
  assert.match(text, /\[\[avp\]\] AVP e\.g\. obesity/);
  assert.deepEqual(parsePoints(text), [
    "birds",
    { text: "AVP e.g. obesity", avp: true },
    { text: "any one of: A / B / C", avp: true },
  ]);
});
