// src/lib/foodTests.js
//
// The fourth virtual lab: the food tests, Paper 6 style. Pure on purpose (no React, no Supabase), so
// the flow and the results can be tested without a browser.
//
// The shape is different from the three quantitative labs on purpose, and that is why it is built
// now: there is no graph here. The student picks a test, picks a sample, watches the reagent, reads
// the colour he sees off a set of swatches, and the results build into a grid whose last column is
// the conclusion. The plan says every lab ends in a bank-format item, and this one's natural item is
// the tick table and the matching question, not a table of numbers.
//
// The colours are the ones Cambridge's mark schemes accept, and the samples are chosen so that every
// conclusion is reached by evidence rather than by guessing which food is which.
//
// Every test records two colours, not one: the colour of the reagent in the tube before anything
// happens, and the colour after. The first is what tells the student the reagent is working; the
// second is what tells him what the sample holds. One column loses half the science, and the before
// colour is also the negative colour, which is why "it stayed blue" means absent rather than "the
// test failed".

export const FOOD_EXPERIMENT = {
  id: "food-tests",
  title: "Food tests",
  path: "/experiments/food-tests",
  // A published Paper 6 question on the same skill, declared by its paper code. The row id is filled
  // in when it is looked up.
  anchor: {
    questionId: "008ec215-8660-4ecf-9a09-fbd903ec6d19",
    code: "0610/61 May/June 2022 Q1(b)",
  },
  bankQuestionCode: "0610/61 May/June 2022 Q1(b)",
};

// The samples on the rack. Named by letter, the way the paper names them, so the student reads
// evidence rather than recognising a food. The fifth is distilled water: the control, because
// without it a colour on a sample does not say whether it came from the sample or from the reagent.
export const SAMPLES = [
  { id: "A", label: "Sample A" },
  { id: "B", label: "Sample B" },
  { id: "C", label: "Sample C" },
  { id: "D", label: "Sample D" },
  { id: "E", label: "Sample E", control: true },
];

// What each sample actually is. The page never shows this before the end: it is the answer.
export const SAMPLE_TRUTH = {
  A: { food: "potato", starch: true, sugar: false, protein: false, lipid: false },
  B: { food: "egg white", starch: false, sugar: false, protein: true, lipid: false },
  // Glucose solution, not milk: milk does contain lactose, but the sample Cambridge puts in front of
  // a student for a reducing sugar is a glucose solution, and one nutrient per sample is what the
  // paper's four unknowns look like.
  C: { food: "glucose solution", starch: false, sugar: true, protein: false, lipid: false },
  D: { food: "cooking oil", starch: false, sugar: false, protein: false, lipid: true },
  E: { food: "distilled water", control: true, starch: false, sugar: false, protein: false, lipid: false },
};

// The four tests, with the reagent and, where it matters, what the test needs besides the reagent.
export const TESTS = [
  {
    id: "iodine",
    name: "Iodine",
    reagent: "iodine solution",
    nutrient: "starch",
    needsHeat: false,
    before: "yellow-brown",
    positive: "blue-black",
    negative: "yellow-brown",
    method: "Add iodine solution to the sample.",
  },
  {
    id: "benedict",
    name: "Benedict's",
    reagent: "Benedict's solution",
    nutrient: "reducing sugar",
    needsHeat: true,
    before: "blue",
    positive: "brick-red",
    negative: "blue",
    method: "Add Benedict's solution and heat in a water bath at 60-80 °C.",
  },
  {
    id: "biuret",
    name: "Biuret",
    reagent: "Biuret solution",
    nutrient: "protein",
    needsHeat: false,
    before: "blue",
    positive: "purple",
    negative: "blue",
    method: "Add Biuret solution to the sample.",
  },
  {
    id: "ethanol",
    name: "Ethanol",
    reagent: "ethanol and water",
    nutrient: "lipid",
    needsHeat: false,
    before: "clear",
    positive: "milky white",
    negative: "clear",
    method: "Add ethanol, shake, then pour into water.",
  },
];

export function testById(id) {
  return TESTS.find((t) => t.id === id) ?? null;
}

export function sampleById(id) {
  return SAMPLES.find((s) => s.id === id) ?? null;
}

// The four colours the student chooses between, per test: the truth and three the same reagent could
// plausibly give. Ascending by how positive they are, so the answer is not always in the same place.
const COLOUR_SETS = {
  iodine: ["yellow-brown", "orange", "blue-black", "colourless"],
  benedict: ["blue", "green", "orange", "brick-red"],
  biuret: ["blue", "pink", "purple", "colourless"],
  ethanol: ["clear", "yellow", "milky white", "blue-black"],
};

// What the student actually sees for one sample with one test.
export function colourFor(sampleId, testId) {
  const truth = SAMPLE_TRUTH[sampleId];
  const test = testById(testId);
  if (!truth || !test) return null;
  return truth[test.nutrient] ? test.positive : test.negative;
}

export function colourChoices(testId) {
  return COLOUR_SETS[testId] ?? [];
}

// The conclusion a colour earns, in the words the mark scheme uses.
export function conclusionFor(testId, colour) {
  const test = testById(testId);
  if (!test || !colour) return "";
  if (colour === test.positive) return `${test.nutrient} present`;
  if (colour === test.negative) return `${test.nutrient} not present`;
  return `${test.nutrient} present in a small amount`;
}

// The colour is positive, negative, or neither of the two ends (a trace), and only the ends are
// marked as settled.
export function isSettled(testId, colour) {
  const test = testById(testId);
  return Boolean(test) && (colour === test.positive || colour === test.negative);
}

// One row per (sample, test). Rows read down the samples, A then B then C, and within a sample in the
// order the tests are taught. The student ran them in whatever order he tapped, but the table he
// reads back has to look like a table: A, C, B is a fault in the reading even when every cell is right.
const TEST_ORDER = ["iodine", "benedict", "biuret", "ethanol"];

export function gridRows(results = []) {
  const ordered = [...results].sort((a, b) => {
    if (a.sampleId !== b.sampleId) return String(a.sampleId).localeCompare(String(b.sampleId));
    const ai = TEST_ORDER.indexOf(a.testId);
    const bi = TEST_ORDER.indexOf(b.testId);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
  });
  return ordered.map((r) => {
    const test = testById(r.testId);
    return {
      ...r,
      testName: test?.name ?? r.testId,
      before: r.before ?? test?.before ?? "",
      conclusion: conclusionFor(r.testId, r.colour),
    };
  });
}

// The four nutrients as keys, because the paper's name for one of them has a space in it.
const KEY_OF_NUTRIENT = {
  starch: "starch",
  "reducing sugar": "sugar",
  protein: "protein",
  lipid: "lipid",
};

// Which nutrients the evidence supports for one sample, from the tests actually run on it.
export function findingsFor(results = [], sampleId) {
  const found = { starch: false, sugar: false, protein: false, lipid: false };
  let tested = 0;
  for (const r of results) {
    if (r.sampleId !== sampleId) continue;
    const test = testById(r.testId);
    if (!test) continue;
    tested += 1;
    const key = KEY_OF_NUTRIENT[test.nutrient];
    if (key && r.colour === test.positive) found[key] = true;
  }
  return { ...found, tested };
}

// The end of the lab: the student is asked which sample contains which nutrient, and the answer is
// checked against the evidence he collected rather than against the truth. A sample he never tested
// is not marked wrong: it is untested.
export function identificationCheck(results = [], sampleId, nutrient) {
  const test = TESTS.find((t) => t.nutrient === nutrient);
  if (!test) return { state: "unknown" };
  const run = results.find((r) => r.sampleId === sampleId && r.testId === test.id);
  if (!run) return { state: "untested", testId: test.id };
  const truth = SAMPLE_TRUTH[sampleId]?.[nutrient];
  const said = run.colour === test.positive;
  return {
    state: said === Boolean(truth) ? "right" : "wrong",
    testId: test.id,
    colour: run.colour,
  };
}

// What the control proves, once it has been run with every reagent: the reagents give their own
// colour on water and nothing more, so a colour on a sample came from the sample.
//
// A control run with one reagent out of four proves nothing about the other three, and saying "the
// reagents gave their own colour on water" from one tube is worse than saying nothing, because it
// sounds like the whole control held. So the count comes out separately from the verdict.
export const controlCount = (results = []) =>
  TESTS.filter((test) => results.some((r) => r.sampleId === "E" && r.testId === test.id)).length;

export const controlRan = (results = []) => controlCount(results) > 0;

export const controlComplete = (results = []) => controlCount(results) === TESTS.length;

export const controlClean = (results = []) =>
  controlComplete(results) &&
  TESTS.every((test) => {
    const run = results.find((r) => r.sampleId === "E" && r.testId === test.id);
    return Boolean(run) && run.colour === test.negative;
  });

// The paper's question needs the four tests seen at least once: that is what makes the grid a
// results table rather than one row.
export const enoughForQuestion = (results = []) => results.length >= 4;

// The answers this experiment writes itself, marked for the teacher's review. The bank question's
// own accepted answers come from the question row and are not written here.
export const ANSWER_REVIEW = [
  {
    id: "reagents",
    where: "The four tests and their reagents",
    accepted: [
      "iodine solution for starch, Benedict's solution heated in a water bath for reducing sugar, Biuret solution for protein, ethanol and water for lipid",
    ],
    markedForReview: true,
  },
  {
    id: "colours",
    where: "The colour each positive test gives",
    accepted: ["blue-black", "brick-red", "purple", "milky white"],
    markedForReview: true,
  },
  {
    id: "conclusion",
    where: "The conclusion column",
    accepted: ["nutrient present or not present, said in words, from the colour observed"],
    markedForReview: true,
  },
  {
    id: "identification",
    where: "Which sample contains which nutrient",
    accepted: ["answered from the tests the student ran, and an untested sample is not marked wrong"],
    markedForReview: true,
  },
];
