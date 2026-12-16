// tests/markSchemeCaps.test.mjs
// node --test tests/markSchemeCaps.test.mjs
//
// Paper 4 mark schemes award more than a flat list of points can say: "any six from eight"
// (a cap), and "any other valid point" (AVP, shown but never auto-credited). These tests pin
// the structure, the scoring and the reporting of a row that cannot be scored as written.

import test from "node:test";
import assert from "node:assert/strict";

import {
  canTickPoint,
  markSchemePlan,
  parsePoints,
  pointsOf,
  pointsToText,
  scoreTickedPoints,
} from "../src/lib/markScheme.js";

const q = (points, max_marks) => ({ mark_scheme_points: points, max_marks });
const header = (group, cap) => ({ group, cap });
const grouped = (text, group) => ({ text, group });
const avp = (text) => ({ text, avp: true });

/* ------------------------------ a plain list is unchanged ------------------------------ */

test("an uncapped list scores exactly as it did before", () => {
  const question = q(["birds", "mammals", "fish"], 2);
  assert.deepEqual(pointsOf(question), ["birds", "mammals", "fish"]);
  assert.equal(scoreTickedPoints(question, []).score, 0);
  assert.equal(scoreTickedPoints(question, [0]).score, 1);
  assert.equal(scoreTickedPoints(question, [0, 2]).score, 2);
  assert.equal(scoreTickedPoints(question, [0, 1, 2]).score, 2, "still capped at the question's marks");
  assert.deepEqual(scoreTickedPoints(question, [0, 1, 2]).problems, []);
});

test("a row of plain text points and a row of {text} points score the same", () => {
  const plain = q(["a", "b"], 2);
  const objects = q([{ text: "a" }, { text: "b" }], 2);
  assert.equal(scoreTickedPoints(plain, [0, 1]).score, scoreTickedPoints(objects, [0, 1]).score);
  assert.deepEqual(pointsOf(objects), ["a", "b"]);
});

/* ------------------------------ a capped group ------------------------------ */

test("a capped group awards the cap and not more", () => {
  const question = q(
    [
      header("similarities", 3),
      grouped("both have a cell wall", "similarities"),
      grouped("both are green", "similarities"),
      grouped("both photosynthesise", "similarities"),
      grouped("both have chloroplasts", "similarities"),
    ],
    3
  );
  const result = scoreTickedPoints(question, [0, 1, 2, 3]);
  assert.equal(result.perGroup.similarities.count, 4);
  assert.equal(result.perGroup.similarities.earned, 3);
  assert.equal(result.score, 3, "four points hit, three marks");
  assert.deepEqual(result.problems, []);
});

test("a capped group awards fewer when fewer points are hit", () => {
  const question = q(
    [
      header("similarities", 3),
      grouped("both have a cell wall", "similarities"),
      grouped("both are green", "similarities"),
      grouped("both photosynthesise", "similarities"),
    ],
    3
  );
  assert.equal(scoreTickedPoints(question, [0]).score, 1);
  assert.equal(scoreTickedPoints(question, [0, 2]).score, 2);
});

test("two capped groups, the 0610/41 Q1(c) shape: 3 for similarities, 3 for differences", () => {
  const question = q(
    [
      header("similarities", 3),
      grouped("s1", "similarities"),
      grouped("s2", "similarities"),
      grouped("s3", "similarities"),
      grouped("s4", "similarities"),
      header("differences", 3),
      grouped("d1", "differences"),
      grouped("d2", "differences"),
      grouped("d3", "differences"),
      grouped("d4", "differences"),
    ],
    6
  );
  assert.equal(scoreTickedPoints(question, [0, 1, 2, 3]).score, 3, "four similarities still earn three");
  assert.equal(scoreTickedPoints(question, [0, 1, 2, 3, 4, 5, 6, 7]).score, 6);
  assert.equal(scoreTickedPoints(question, [4, 5, 6, 7]).score, 3);
  assert.equal(scoreTickedPoints(question, [0, 1, 2, 4]).score, 4, "three from one group plus one from the other");
});

test("an ungrouped point next to a capped group is still one mark", () => {
  const question = q(
    [
      header("examples", 2),
      grouped("a", "examples"),
      grouped("b", "examples"),
      grouped("c", "examples"),
      { group: null },
      "a named example",
    ],
    3
  );
  assert.equal(scoreTickedPoints(question, [0, 1, 2]).score, 2);
  assert.equal(scoreTickedPoints(question, [0, 1, 2, 3]).score, 3);
});

/* ------------------------------ AVP ------------------------------ */

test("an AVP point never scores on its own", () => {
  const question = q(["birds", "mammals", avp("any other valid point")], 2);
  const result = scoreTickedPoints(question, [2]);
  assert.equal(result.score, 0);
  assert.deepEqual(result.avpTicked, [2], "it is reported as ticked, but it earns nothing");
  assert.equal(scoreTickedPoints(question, [0, 1, 2]).score, 2);
});

test("an AVP point is shown to the student but cannot be ticked", () => {
  const question = q(["birds", avp("any other valid point")], 2);
  assert.deepEqual(pointsOf(question), ["birds", "any other valid point"]);
  const plan = markSchemePlan(question);
  assert.equal(canTickPoint(plan, [], 0), true);
  assert.equal(canTickPoint(plan, [], 1), false, "an AVP point is not something to claim");
});

test("a capped group stops taking ticks once its cap is reached", () => {
  const question = q(
    [header("examples", 2), grouped("a", "examples"), grouped("b", "examples"), grouped("c", "examples")],
    2
  );
  const plan = markSchemePlan(question);
  assert.equal(canTickPoint(plan, [], 0), true);
  assert.equal(canTickPoint(plan, [0], 1), true);
  assert.equal(canTickPoint(plan, [0, 1], 2), false, "the cap is two");
  assert.equal(canTickPoint(plan, [0, 1], 0), true, "an already ticked point can always be unticked");
});

/* ------------------------------ malformed rows are reported ------------------------------ */

test("a point naming a group the scheme never declares is reported", () => {
  const question = q([grouped("a", "similarities"), grouped("b", "differences")], 2);
  const plan = markSchemePlan(question);
  assert.equal(plan.problems.length, 2);
  assert.match(plan.problems[0], /similarities/);
  assert.match(plan.problems[0], /never declares/);
  assert.equal(scoreTickedPoints(question, [0, 1]).score, 2, "it still scores conservatively, and says so");
});

test("a group declared twice is reported", () => {
  const plan = markSchemePlan(q([header("examples", 2), grouped("a", "examples"), header("examples", 3)], 2));
  assert.match(plan.problems.join(" "), /more than once/);
});

test("a cap that is not a positive whole number is reported and never guessed", () => {
  for (const cap of [0, -1, "three", 2.5, Number.NaN]) {
    const plan = markSchemePlan(q([header("examples", cap), grouped("a", "examples")], 2));
    assert.match(plan.problems.join(" "), /positive whole number/, `cap ${String(cap)}`);
    assert.equal(plan.groups[0].cap, null, "an unusable cap is not applied");
  }
});

test("a group with no points, and a cap larger than the listed points, are both reported", () => {
  const empty = markSchemePlan(q([header("examples", 2)], 2));
  assert.match(empty.problems.join(" "), /no points under it/);

  const short = markSchemePlan(q([header("examples", 3), grouped("a", "examples"), grouped("b", "examples")], 3));
  assert.match(short.problems.join(" "), /caps at 3 but lists only 2 points/);
});

test("a scheme that cannot reach the question's marks is reported", () => {
  const question = q([header("examples", 2), grouped("a", "examples"), grouped("b", "examples")], 4);
  const plan = markSchemePlan(question);
  assert.match(plan.problems.join(" "), /can award 2 marks but the question is worth 4/);
});

test("a group cap above the question's marks is reported", () => {
  const question = q([header("examples", 5), grouped("a", "examples"), grouped("b", "examples")], 2);
  assert.match(markSchemePlan(question).problems.join(" "), /more than the question's 2 marks/);
});

test("a legacy flat row is never reported for being short of the marks", () => {
  const plan = markSchemePlan(q(["one point"], 4));
  assert.deepEqual(plan.problems, [], "flat rows keep today's behaviour, quietly capped at the marks");
});

/* ------------------------------ the admin box ------------------------------ */

test("group headers and AVP markers are read from the admin text", () => {
  const points = parsePoints(
    ["[[group similarities cap 3]]", "• both have a cell wall", "[[avp]] any other valid point", "birds"].join("\n")
  );
  assert.deepEqual(points, [
    { group: "similarities", cap: 3 },
    "both have a cell wall",
    { text: "any other valid point", avp: true },
    "birds",
  ]);
  assert.deepEqual(pointsOf({ mark_scheme_points: points }), ["both have a cell wall", "any other valid point", "birds"]);
});

test("a capped row survives a trip through the admin box", () => {
  const before = [
    header("similarities", 3),
    grouped("both have a cell wall", "similarities"),
    { group: null },
    avp("any other valid point"),
    "birds",
  ];
  const text = pointsToText(q(before, 4));
  assert.match(text, /\[\[group similarities cap 3\]\]/);
  assert.match(text, /\[\[end\]\]/);
  assert.match(text, /\[\[avp\]\] any other valid point/);
  const after = parsePoints(text);
  assert.deepEqual(after, [
    { group: "similarities", cap: 3 },
    "both have a cell wall",
    { group: null },
    { text: "any other valid point", avp: true },
    "birds",
  ]);
  assert.deepEqual(
    markSchemePlan({ mark_scheme_points: after, max_marks: 4 }).points.map((p) => p.group),
    ["similarities", null, null],
    "the header still puts the next point in its group, and [[end]] closes it"
  );
  assert.equal(scoreTickedPoints({ mark_scheme_points: after, max_marks: 4 }, [0]).score, 1);
});

test("a plain row round-trips as plain text", () => {
  assert.equal(pointsToText(q(["birds", "mammals"], 2)), "birds\nmammals");
  assert.deepEqual(parsePoints("birds\nmammals"), ["birds", "mammals"]);
});

test("a mistyped marker is reported and is not a point", () => {
  // The rule since grading-acceptance-7: a line starting with a marker the grader does not know is
  // reported and not scored, so it can never become a tickable point. It used to be both.
  const plan = markSchemePlan(q(["[[grup similarities cap 3]]", "a"], 2));
  assert.match(plan.problems.join(" "), /marker this grader does not recognise/);
  assert.deepEqual(pointsOf(q(["[[grup similarities cap 3]]", "a"], 2)), ["a"], "the mistyped marker is not a point");
  assert.equal(scoreTickedPoints(q(["[[grup similarities cap 3]]", "a"], 2), [0]).score, 1, "the one real point still earns");
});
