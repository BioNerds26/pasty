// src/lib/experiments.js
//
// The virtual lab: the switch that keeps it closed, and the numbers behind the enzyme and
// temperature experiment. Pure on purpose (no React, no Supabase), so the flow can be tested
// without a browser.
//
// EVERY NUMBER THIS FILE PRODUCES IS SIMULATED. The page says so wherever a reading appears.

// This experiment is not switched on here. It is a row in public.feature_flags (key
// "enzyme_lab"), managed from Admin -> Test features, and it starts at Admins only. The accepted
// answers below have not been read by a biology teacher yet, and nothing goes live to students
// before they have been.

export const EXPERIMENT = {
  id: "enzyme-temperature",
  title: "Enzyme and temperature",
  path: "/experiments/enzyme-temperature",
  bankQuestionId: "58bc63f7-a856-483e-9239-2129703b105c",
  bankQuestionCode: "0610/61 May/June 2022 Q1(a)(vi)",
};

// What the bench holds fixed. The constants bar shows these for the whole experiment.
export const CONSTANTS = [
  { id: "ph", label: "pH", value: "7.0" },
  { id: "starch", label: "Starch", value: "1%" },
  { id: "volume", label: "Vol", value: "5 cm³" },
  { id: "enzyme", label: "Enzyme", value: "1%" },
];

// The five things a plan can name. Only temperature can be changed on this bench.
export const VARIABLES = [
  { id: "temperature", label: "Temperature", note: "the water bath" },
  { id: "starch", label: "Starch concentration", note: "how much starch is in the tube" },
  { id: "enzyme", label: "Enzyme concentration", note: "how much amylase is in the tube" },
  { id: "ph", label: "pH", note: "the buffer in the tube" },
  { id: "volume", label: "Volume of starch solution", note: "how much liquid is in the tube" },
];

export const DEPENDENT_CHOICES = [
  { id: "time", label: "Time for the starch to disappear", note: "stopwatch, in seconds" },
  { id: "starch", label: "Starch concentration", note: "how much starch is left" },
  { id: "enzyme", label: "Enzyme concentration", note: "how much amylase is left" },
  { id: "ph", label: "pH", note: "the pH at the end" },
];

export const TEMPERATURES = [10, 20, 30, 40, 50, 60];
export const NO_CHANGE_SECONDS = 120;

// The temperatures a plan has to cover. Four is the fewest that can show a curve, and the top of
// the bath's range has to be one of them: that is where the enzyme stops working, and the student
// should meet it in his own readings rather than be told about it.
export const MIN_PLANNED_TEMPS = 4;

export function planTempsProblem(temps = []) {
  const chosen = [...new Set(temps)].filter((t) => TEMPERATURES.includes(t));
  if (chosen.length < MIN_PLANNED_TEMPS) return "Choose at least four temperatures.";
  if (!chosen.includes(TEMPERATURES[TEMPERATURES.length - 1])) {
    return `Add ${TEMPERATURES[TEMPERATURES.length - 1]} °C: the top of the bath has to be in your plan.`;
  }
  return null;
}

// The one fair plan for this bench: change temperature, measure the time, hold the rest.
export const FAIR_PLAN = {
  independent: "temperature",
  dependent: "time",
  constant: ["starch", "enzyme", "ph", "volume"],
};

export const labelOf = (id) =>
  VARIABLES.find((v) => v.id === id)?.label ??
  DEPENDENT_CHOICES.find((v) => v.id === id)?.label ??
  id;

// A label that starts a sentence keeps its capital; the same label inside a sentence does not.
// "pH" is left alone: its second letter is already a capital.
const midSentence = (text) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

const listWords = (items, { mid = false } = {}) => {
  const names = items.map((id) => (mid ? midSentence(labelOf(id)) : labelOf(id)));
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
};

// The variables a plan leaves free to change: everything that is not the one thing he chose to
// change and is not held constant. The bench only holds what the constants list holds, so anything
// missing from that list changes in every trial.
export function stillChanging(plan = {}) {
  const { independent, constant = [] } = plan;
  return VARIABLES.map((v) => v.id).filter((id) => id !== independent && !constant.includes(id));
}

// The plan with everything held that can be held: one thing changes, the rest stay the same.
export function holdEverythingElse(plan = {}) {
  return { ...plan, constant: VARIABLES.map((v) => v.id).filter((id) => id !== plan.independent) };
}

// Why this plan is not a fair test, and what to change. The bench only changes temperature, so
// anything the plan does not hold constant changes too: two things at once, and the student
// cannot tell which one caused the result.
export function planProblems(plan = {}) {
  const { independent, dependent, constant = [] } = plan;
  const problems = [];

  if (!independent) {
    problems.push({ code: "no-independent", message: "Choose the one thing you will change." });
  }
  if (!dependent) {
    problems.push({ code: "no-dependent", message: "Choose the one thing you will measure." });
  }

  const changing = new Set();
  if (independent) changing.add(independent);
  for (const id of stillChanging({ independent, constant })) changing.add(id);

  if (changing.size > 1) {
    problems.push({
      code: "two-changes",
      changing: [...changing],
      message: `You changed ${listWords([...changing], { mid: true })} at the same time. If two things change at once you cannot tell which one caused your result, so this was not a fair test.`,
    });
  }

  if (independent && independent !== "temperature") {
    problems.push({
      code: "wrong-independent",
      message: `This bench can only change the temperature. It cannot change the ${midSentence(labelOf(independent))}, so the trial would change temperature while you watch something else.`,
    });
  }

  if (dependent && dependent !== "time") {
    problems.push({
      code: "wrong-dependent",
      message: `You said you would measure ${labelOf(dependent)}. This bench measures one thing: the time for the starch to disappear.`,
    });
  }

  if (dependent && constant.includes(dependent)) {
    problems.push({
      code: "dependent-constant",
      message: `You said you would measure ${labelOf(dependent)} and also keep it the same. It can only be one or the other.`,
    });
  }

  return problems;
}

export const isFairPlan = (plan) => planProblems(plan).length === 0;

// The plan the retry button puts in place. Always the fair plan for this bench.
export const fixedPlan = () => ({ ...FAIR_PLAN, constant: [...FAIR_PLAN.constant] });

// One short sentence for a result that cannot be recorded. The full problem list is what the design
// step shows while he is choosing; by the time he has run a trial, a single calm line is enough.
export function shortReason(problems = [], plan = {}) {
  const first = problems[0];
  if (!first) return "";
  if (first.code === "two-changes") {
    const names = first.changing ?? [];
    if (names.length === 2) return `You changed ${listWords(names, { mid: true })} at the same time.`;
    return `You changed ${names.length} things at the same time.`;
  }
  if (first.code === "wrong-dependent") {
    return `This bench measures the time, not the ${midSentence(labelOf(plan.dependent))}.`;
  }
  if (first.code === "wrong-independent") {
    return `This bench can only change the temperature, not the ${midSentence(labelOf(plan.independent))}.`;
  }
  if (first.code === "dependent-constant") {
    return `You cannot measure ${midSentence(labelOf(plan.dependent))} and hold it the same.`;
  }
  if (first.code === "no-independent" || first.code === "no-dependent") {
    return "The plan is missing something, so this result has nothing to compare.";
  }
  return "This was not a fair test.";
}

// What the retry button promises, in the student's own plan's words.
export function fixLabel(problems = []) {
  const first = problems[0];
  if (!first) return "Fix it and retry";
  if (first.code === "two-changes") {
    const extra = (first.changing ?? []).filter((id) => id !== "temperature");
    return extra.length
      ? `Keep ${listWords(extra, { mid: true })} the same and retry`
      : "Change temperature only and retry";
  }
  if (first.code === "wrong-dependent" || first.code === "dependent-constant") {
    return "Measure the time instead and retry";
  }
  if (first.code === "wrong-independent") {
    return "Change the temperature instead and retry";
  }
  return "Fix it and retry";
}

// The simulated times, in seconds. 60 °C has no time: the enzyme is denatured, so the iodine
// stays blue for as long as the student waits.
const SIMULATED_SECONDS = { 10: 118, 20: 74, 30: 52, 40: 41, 50: 45, 60: null };

// One reading per (temperature, attempt). Deterministic, so the same trial always gives the same
// number: attempt 1 is the honest reading, attempt 2 a close repeat, and the third attempt at
// 40 °C is the anomalous one the student has to notice and deal with.
export function readingFor(tempC, attempt) {
  const base = SIMULATED_SECONDS[tempC];
  if (base === null) return { seconds: null, noChange: true };
  if (tempC === 40 && attempt >= 3) return { seconds: 79, noChange: false };
  if (attempt === 2) return { seconds: base + 2, noChange: false };
  if (attempt >= 3) return { seconds: base + 3, noChange: false };
  return { seconds: base, noChange: false };
}

// Which instrument the student has to read himself. A new temperature means setting the water
// bath, so he reads the thermometer; a repeat means reading the stopwatch he just stopped.
export const instrumentFor = (attempt) => (attempt <= 1 ? "thermometer" : "stopwatch");

// The thermometer has a line every 10 °C and the stopwatch shows minutes and seconds, so both
// readings have exactly one right answer.
export function readingIsRight(instrument, typed, truth) {
  const value = Number(String(typed ?? "").trim());
  if (!Number.isFinite(value)) return false;
  return value === truth;
}

// What to say when the reading does not match the instrument, without simply handing over the
// answer.
export function readingHint(instrument, truth) {
  if (instrument === "stopwatch") {
    const mm = String(Math.floor(truth / 60)).padStart(2, "0");
    const ss = String(truth % 60).padStart(2, "0");
    return `The display shows ${mm}:${ss}. That is ${Math.floor(truth / 60)} minute${truth < 120 ? "" : "s"} and ${truth % 60} seconds: type the whole time in seconds.`;
  }
  return "Look again: read the number at the top of the red column.";
}

// A row per temperature, in temperature order, with the readings the student kept.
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
    }));
}

// The mean of the readings the student kept. A "no change" reading has no number to average.
export function meanOf(readings = []) {
  const kept = readings.filter((r) => !r.excluded && !r.noChange && Number.isFinite(r.seconds));
  if (!kept.length) return null;
  const total = kept.reduce((sum, r) => sum + r.seconds, 0);
  return Math.round((total / kept.length) * 10) / 10;
}

// The optimum is the temperature with the shortest time: the enzyme works fastest there.
export function optimumOf(trials = []) {
  const rows = tableRows(trials).filter((r) => r.mean !== null);
  if (!rows.length) return null;
  return rows.reduce((best, r) => (r.mean < best.mean ? r : best), rows[0]).tempC;
}

// The two readings that disagree with the anomaly, used to offer the exclusion in the student's
// own words.
export function anomalyAt(trials = []) {
  const byTemp = new Map();
  for (const t of trials) {
    if (t.noChange || t.excluded) continue;
    if (!byTemp.has(t.tempC)) byTemp.set(t.tempC, []);
    byTemp.get(t.tempC).push(t);
  }
  for (const [tempC, readings] of byTemp) {
    if (readings.length < 3) continue;
    const sorted = [...readings].sort((a, b) => a.seconds - b.seconds);
    const highest = sorted[sorted.length - 1];
    const rest = sorted.slice(0, -1);
    const restMean = rest.reduce((s, r) => s + r.seconds, 0) / rest.length;
    if (highest.seconds - restMean > 20) return { tempC, reading: highest, others: rest };
  }
  return null;
}

// What the student has left to do. A guided first experiment: the repeat at 40 °C is what shows
// him that one reading can be wrong, so the page asks for it in plain words.
export function nextTask(trials = []) {
  const temps = new Set(trials.map((t) => t.tempC));
  if (!trials.length) return "Set a temperature and run your first trial.";
  if (!temps.has(60)) return "Run a trial at 60 °C. Something different happens there.";
  if (temps.size < 4) return "Run a trial at another temperature. You need at least four to see the pattern.";
  const at40 = trials.filter((t) => t.tempC === 40).length;
  if (at40 < 3) return "Repeat 40 °C. A repeat tells you whether your reading is reliable.";
  return "You have enough readings. Answer the two questions to finish.";
}

export const canFinish = (trials = []) => {
  const temps = new Set(trials.map((t) => t.tempC));
  return temps.size >= 4 && temps.has(60) && trials.filter((t) => t.tempC === 40).length >= 3;
};

// The accepted answers this experiment writes itself, marked for the teacher's review. The bank
// question's own accepted answers come from the question row and are not written here.
export const ANSWER_REVIEW = [
  {
    id: "independent",
    where: "Step 1, what will you change",
    accepted: ["temperature"],
    markedForReview: true,
  },
  {
    id: "dependent",
    where: "Step 2, what will you measure",
    accepted: ["time"],
    markedForReview: true,
  },
  {
    id: "constants",
    where: "Step 3, what will you keep the same",
    accepted: ["starch", "enzyme", "ph", "volume"],
    markedForReview: true,
  },
  {
    id: "temperatures",
    where: "Step 1, which temperatures to test",
    accepted: ["at least four of 10, 20, 30, 40, 50 and 60 °C, including 60 °C"],
    markedForReview: true,
  },
  {
    id: "optimum",
    where: "Exit question 1, where the enzyme works fastest",
    accepted: ["the temperature with the shortest time on the student's own graph"],
    markedForReview: true,
  },
];
