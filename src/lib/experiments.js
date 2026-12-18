// src/lib/experiments.js
//
// The virtual lab: the switch that keeps it closed, and the numbers behind the enzyme and
// temperature experiment. Pure on purpose (no React, no Supabase), so the flow can be tested
// without a browser.
//
// EVERY NUMBER THIS FILE PRODUCES IS SIMULATED. The page says so wherever a reading appears.
//
// Rebuilt to the shape the owner asked for after using the lab: the experiment teaches, it does not
// quiz. One screen, the bench on it, two sentences saying what changes, what is measured and why
// that is a fair test; he sets the water bath, runs the trial, reads the thermometer and the
// stopwatch by tapping the reading he sees; the table and the graph fill themselves and the graph
// says what the peak means. One question at the end, and it is the real paper's.
//
// This experiment is not switched on here. It is a row in public.feature_flags (key
// "enzyme_lab"), managed from Admin -> Test features, and it starts at Admins only.

export const EXPERIMENT = {
  id: "enzyme-temperature",
  title: "Enzyme and temperature",
  path: "/experiments/enzyme-temperature",
  // The one question this experiment ends in. A lab with no anchor ends at its results with a plain
  // line saying so, rather than in an empty step.
  anchor: {
    questionId: "58bc63f7-a856-483e-9239-2129703b105c",
    code: "0610/61 May/June 2022 Q1(a)(vi)",
  },
  bankQuestionId: "58bc63f7-a856-483e-9239-2129703b105c",
  bankQuestionCode: "0610/61 May/June 2022 Q1(a)(vi)",
};

// What the bench holds fixed. The bar shows these the whole time: they are the "everything else
// stays the same" that makes it a fair test.
export const CONSTANTS = [
  { id: "ph", label: "pH", value: "7.0" },
  { id: "starch", label: "Starch", value: "1%" },
  { id: "volume", label: "Vol", value: "5 cm³" },
  { id: "enzyme", label: "Enzyme", value: "1%" },
];

export const TEMPERATURES = [10, 20, 30, 40, 50, 60];
export const NO_CHANGE_SECONDS = 120;

// The two sentences under the bench. Information, not a question.
export const WHAT_YOU_DO =
  "You are changing the temperature of the water bath. You are measuring the time it takes for the starch to disappear: the iodine goes from blue-black to colourless.";
export const WHY_IT_IS_FAIR =
  "Everything else stays the same in every trial, the starch, the enzyme, the pH and the volume, and that is what makes it a fair test.";

// The simulated times, in seconds. 60 °C has no time: the enzyme is denatured, so the iodine
// stays blue for as long as the student waits.
const SIMULATED_SECONDS = { 10: 118, 20: 74, 30: 52, 40: 41, 50: 45, 60: null };

// One reading per (temperature, attempt). Deterministic, so the same trial always gives the same
// number: a second run at the same temperature is a close repeat.
export function readingFor(tempC, attempt) {
  const base = SIMULATED_SECONDS[tempC];
  if (base === null) return { seconds: null, noChange: true };
  if (!Number.isFinite(base)) return { seconds: null, noChange: true };
  if (attempt === 2) return { seconds: base + 2, noChange: false };
  if (attempt >= 3) return { seconds: base + 3, noChange: false };
  return { seconds: base, noChange: false };
}

// The stopwatch as the student sees it: minutes and seconds, so 79 seconds reads 01:19.
export function stopwatchDisplay(seconds) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

// Reading an instrument is a tap, not typing: the truth and three numbers a student could plausibly
// read off the same instrument, in ascending order so the right one is not always in the same place.
const withChoices = (truth, distractors) => {
  const picked = [truth];
  for (const value of distractors) {
    if (!Number.isFinite(value) || value <= 0 || picked.includes(value)) continue;
    picked.push(value);
    if (picked.length === 4) break;
  }
  return picked.sort((a, b) => a - b);
};

// The thermometer has a line every 10 °C, so the plausible misreadings are the neighbouring lines.
export function thermometerChoices(tempC) {
  return withChoices(tempC, [tempC - 10, tempC + 10, tempC + 20]);
}

// The stopwatch shows minutes and seconds. The two misreadings students really make are the
// seconds on their own, and the display read as one number: 01:19 as 19, or as 119.
export function stopwatchChoices(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return withChoices(seconds, [
    rest,
    Number(`${minutes}${String(rest).padStart(2, "0")}`),
    seconds - 10,
    seconds + 10,
    seconds + 20,
  ]);
}

export function thermometerHint(truth, tapped) {
  if (truth === tapped) return "";
  return `The red column is level with the ${truth} line. You tapped ${tapped}: count the lines up from the bottom.`;
}

export function stopwatchHint(truth, tapped) {
  if (truth === tapped) return "";
  const rest = truth % 60;
  const lead =
    tapped === rest
      ? ` You tapped ${tapped}, which is only the seconds: the stopwatch shows minutes as well.`
      : "";
  return `The stopwatch reads ${stopwatchDisplay(truth)}, which is ${truth} seconds. You tapped ${tapped}.${lead}`;
}

// The mean of the readings the student kept. A "no change" reading has no number to average.
export function meanOf(readings = []) {
  const kept = readings.filter((r) => !r.noChange && Number.isFinite(r.seconds));
  if (!kept.length) return null;
  const total = kept.reduce((sum, r) => sum + r.seconds, 0);
  return Math.round((total / kept.length) * 10) / 10;
}

// A row per temperature, in temperature order. The table builds itself from this.
export function tableRows(trials = []) {
  const byTemp = new Map();
  for (const t of trials) {
    if (!byTemp.has(t.tempC)) byTemp.set(t.tempC, []);
    byTemp.get(t.tempC).push(t);
  }
  return [...byTemp.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([tempC, readings]) => ({
      tempC,
      readings: [...readings].sort((a, b) => a.attempt - b.attempt),
      mean: meanOf(readings),
      noChange: readings.every((r) => r.noChange),
    }));
}

// The optimum is the temperature with the shortest time: the enzyme works fastest there.
export function optimumOf(trials = []) {
  const rows = tableRows(trials).filter((r) => r.mean !== null);
  if (!rows.length) return null;
  return rows.reduce((best, r) => (r.mean < best.mean ? r : best), rows[0]);
}

// The one line the graph says when the curve turns, so the student does not have to work out what
// a peak means. This replaces the old exit question about the fastest temperature.
export function optimumLine(optimum, trials = []) {
  if (!optimum) return "";
  const neverCleared = [...new Set(trials.filter((t) => t.noChange).map((t) => t.tempC))].sort((a, b) => a - b);
  const tail = neverCleared.length
    ? ` Past that the enzyme loses its shape and stops working, which is why the iodine never cleared at ${neverCleared[0]} °C.`
    : " Past that the enzyme loses its shape and stops working.";
  return `The enzyme worked fastest at ${optimum.tempC} °C: ${optimum.mean} seconds.${tail}`;
}

// The paper's question needs one reading and no more: it is a question about the apparatus, not
// about his numbers, and gating it behind a third trial only made him run a trial he did not want.
export const enoughForQuestion = (trials = []) => trials.length >= 1;

// The accepted answers this experiment writes itself, marked for the teacher's review. The bank
// question's own accepted answers come from the question row and are not written here.
export const ANSWER_REVIEW = [
  {
    id: "opening",
    where: "The two sentences under the bench",
    accepted: [
      "changing the temperature of the water bath, measuring the time for the starch to disappear, everything else held",
    ],
    markedForReview: true,
  },
  {
    id: "instruments",
    where: "The four readings offered for the thermometer and the stopwatch",
    accepted: ["the reading the instrument shows, with three plausible misreadings beside it"],
    markedForReview: true,
  },
  {
    id: "optimum",
    where: "The line on the graph when the curve turns",
    accepted: ["the enzyme works fastest at the optimum, and is denatured above it"],
    markedForReview: true,
  },
];
