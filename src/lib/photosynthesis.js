// src/lib/photosynthesis.js
//
// The second virtual lab: photosynthesis and light, Paper 6 style. Pure on purpose (no React, no
// Supabase), so the flow can be tested without a browser, the same way experiments.js is.
//
// EVERY NUMBER THIS FILE PRODUCES IS SIMULATED. The page says so wherever a reading appears.
//
// The simulated readings are Cambridge's own, from 0610/62 Oct/Nov 2020 Q2(b): an aquatic plant in
// water, a lamp at different distances, the bubbles of oxygen counted in three minutes, and the
// rate given per minute. A student who later meets that paper finds his own table in it.
//
// This experiment is not switched on here. It is a row in public.feature_flags (key
// "photosynthesis_lab"), managed from Admin -> Test features, and it starts at Admins only. The
// accepted answers below have not been read by a biology teacher yet, and nothing goes live to
// students before they have been.

export const PHOTO_EXPERIMENT = {
  id: "photosynthesis",
  title: "Photosynthesis and light",
  path: "/experiments/photosynthesis",
  // 0610/62 Oct/Nov 2020 Q2(b)(i): 309 bubbles in three minutes at 120 cm, so 103 bubbles per
  // minute. It is the same skill the bench has just made the student do, in Cambridge's words.
  bankQuestionId: "ce158d22-159f-4341-8c43-9c9408fd71b4",
  bankQuestionCode: "0610/62 Oct/Nov 2020 Q2(b)(i)",
};

// What the bench holds fixed. The constants bar shows these for the whole experiment, and they are
// the variables the papers name as "should have been kept constant" for this investigation.
export const PHOTO_CONSTANTS = [
  { id: "temperature", label: "Temp", value: "25 °C" },
  { id: "co2", label: "CO₂", value: "1%" },
  { id: "plant", label: "Plant", value: "Elodea" },
  { id: "time", label: "Time", value: "3 min" },
  { id: "lamp", label: "Lamp", value: "60 W" },
];

// The four things a plan can name. Only the lamp can be changed on this bench. Temperature and
// carbon dioxide concentration are the other two independent variables the papers really use
// (0610/61 Oct/Nov 2021 Q2, 0610/63 May/June 2021 Q2), which is why they are offered here: a
// student who picks one has not made a silly choice, he has picked a fair test this bench cannot do.
export const PHOTO_VARIABLES = [
  { id: "light", label: "Light intensity", note: "how far the lamp is from the plant" },
  { id: "temperature", label: "Temperature", note: "the water the plant stands in" },
  { id: "co2", label: "Carbon dioxide concentration", note: "the sodium hydrogencarbonate in the water" },
  { id: "plant", label: "The plant", note: "which sprig of Elodea you use" },
  { id: "time", label: "Time you count for", note: "three minutes, or longer" },
  { id: "lamp", label: "The lamp", note: "a 60 W bulb, or a different one" },
];

// What a plan could measure. Only one of these is what this bench reads.
export const PHOTO_DEPENDENT_CHOICES = [
  {
    id: "bubbles",
    label: "Number of bubbles of oxygen in three minutes",
    note: "the bubble counter, counting every bubble that leaves the plant",
  },
  {
    id: "volume",
    label: "Volume of gas collected",
    note: "a gas syringe, in cm³",
  },
  {
    id: "indicator",
    label: "Colour of hydrogencarbonate indicator",
    note: "purple, red or yellow",
  },
  {
    id: "temperature",
    label: "Temperature of the water",
    note: "the thermometer in the beaker",
  },
];

// The distances the lamp can stand at, in cm. These are the paper's own set: 80 to 200 cm.
export const DISTANCES = [80, 100, 120, 140, 160, 180, 200];
export const COUNT_SECONDS = 180;
export const MIN_PLANNED_DISTANCES = 4;
// The rate has to stop rising somewhere, or there is no plateau to meet. It stops at the near end,
// so a plan has to bring the lamp close enough to find it.
export const NEAR_DISTANCE = 100;

export function planDistancesProblem(distances = []) {
  const chosen = [...new Set(distances)].filter((d) => DISTANCES.includes(d));
  if (chosen.length < MIN_PLANNED_DISTANCES) return "Choose at least four distances.";
  if (!chosen.some((d) => d <= NEAR_DISTANCE)) {
    return `Add ${DISTANCES[0]} cm or ${NEAR_DISTANCE} cm: the lamp has to come close enough for the rate to stop rising.`;
  }
  return null;
}

// The one fair plan for this bench: change the light, count the bubbles, hold the rest.
export const PHOTO_FAIR_PLAN = {
  independent: "light",
  dependent: "bubbles",
  constant: ["temperature", "co2", "plant", "time", "lamp"],
};

export const photoLabelOf = (id) =>
  PHOTO_VARIABLES.find((v) => v.id === id)?.label ??
  PHOTO_DEPENDENT_CHOICES.find((v) => v.id === id)?.label ??
  id;

// A label that starts a sentence keeps its capital; the same label inside a sentence does not.
const midSentence = (text) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

const listWords = (items, { mid = false } = {}) => {
  const names = items.map((id) => (mid ? midSentence(photoLabelOf(id)) : photoLabelOf(id)));
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
};

// The variables a plan leaves free to change: everything that is not the one thing he chose to
// change and is not held constant.
export function photoStillChanging(plan = {}) {
  const { independent, constant = [] } = plan;
  return PHOTO_VARIABLES.map((v) => v.id).filter((id) => id !== independent && !constant.includes(id));
}

// The plan with everything held that can be held.
export function photoHoldEverythingElse(plan = {}) {
  return { ...plan, constant: PHOTO_VARIABLES.map((v) => v.id).filter((id) => id !== plan.independent) };
}

// Why this plan is not a fair test, and what to change.
export function photoPlanProblems(plan = {}) {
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
  for (const id of photoStillChanging({ independent, constant })) changing.add(id);

  if (changing.size > 1) {
    problems.push({
      code: "two-changes",
      changing: [...changing],
      message: `You changed ${listWords([...changing], { mid: true })} at the same time. If two things change at once you cannot tell which one caused your result, so this was not a fair test.`,
    });
  }

  if (independent && independent !== "light") {
    problems.push({
      code: "wrong-independent",
      message: `This bench can only move the lamp. It cannot change the ${midSentence(photoLabelOf(independent))}, so the trial would change the light while you watch something else.`,
    });
  }

  if (dependent && dependent !== "bubbles") {
    problems.push({
      code: "wrong-dependent",
      message: `You said you would measure ${photoLabelOf(dependent)}. This bench counts one thing: the bubbles of oxygen leaving the plant in three minutes.`,
    });
  }

  if (dependent && constant.includes(dependent)) {
    problems.push({
      code: "dependent-constant",
      message: `You said you would measure ${photoLabelOf(dependent)} and also keep it the same. It can only be one or the other.`,
    });
  }

  return problems;
}

export const isPhotoFairPlan = (plan) => photoPlanProblems(plan).length === 0;

// The plan the retry button puts in place.
export const photoFixedPlan = () => ({
  ...PHOTO_FAIR_PLAN,
  constant: [...PHOTO_FAIR_PLAN.constant],
});

// One short sentence for a result that cannot be recorded.
export function photoShortReason(problems = [], plan = {}) {
  const first = problems[0];
  if (!first) return "";
  if (first.code === "two-changes") {
    const names = first.changing ?? [];
    if (names.length === 2) return `You changed ${listWords(names, { mid: true })} at the same time.`;
    return `You changed ${names.length} things at the same time.`;
  }
  if (first.code === "wrong-dependent") {
    return `This bench counts bubbles, not the ${midSentence(photoLabelOf(plan.dependent))}.`;
  }
  if (first.code === "wrong-independent") {
    return `This bench can only move the lamp, not change the ${midSentence(photoLabelOf(plan.independent))}.`;
  }
  if (first.code === "dependent-constant") {
    return `You cannot measure ${midSentence(photoLabelOf(plan.dependent))} and hold it the same.`;
  }
  if (first.code === "no-independent" || first.code === "no-dependent") {
    return "The plan is missing something, so this result has nothing to compare.";
  }
  return "This was not a fair test.";
}

// What the retry button promises, in the student's own plan's words.
export function photoFixLabel(problems = []) {
  const first = problems[0];
  if (!first) return "Fix it and retry";
  if (first.code === "two-changes") {
    const extra = (first.changing ?? []).filter((id) => id !== "light");
    return extra.length
      ? `Keep ${listWords(extra, { mid: true })} the same and retry`
      : "Change the light only and retry";
  }
  if (first.code === "wrong-dependent" || first.code === "dependent-constant") {
    return "Count the bubbles instead and retry";
  }
  if (first.code === "wrong-independent") {
    return "Change the light instead and retry";
  }
  return "Fix it and retry";
}

// The bubbles counted in three minutes. Cambridge's numbers, from 0610/62 Oct/Nov 2020 Q2(b)(ii):
// the rate stays level while the lamp is close and then falls away as it is moved back.
const SIMULATED_BUBBLES = { 80: 312, 100: 312, 120: 309, 140: 264, 160: 162, 180: 96, 200: 57 };

// One reading per (distance, attempt). Deterministic, so the same trial always gives the same
// number: attempt 1 is the honest reading, attempt 2 a close repeat, and the third attempt at a
// distance the student repeats is the anomalous one he has to notice and deal with. It follows
// whichever distance he chooses to repeat, so a plan of four distances can always be finished.
export function photoReadingFor(distanceCm, attempt) {
  const base = SIMULATED_BUBBLES[distanceCm];
  if (!Number.isFinite(base)) return { bubbles: null, error: true };
  if (attempt >= 3) return { bubbles: Math.round(base * 0.55), error: false };
  if (attempt === 2) return { bubbles: base + 3, error: false };
  return { bubbles: base, error: false };
}

// Which instrument the student has to read himself. A new distance means moving the lamp, so he
// reads the metre rule; a repeat means reading the counter he just watched.
export const photoInstrumentFor = (attempt) => (attempt <= 1 ? "rule" : "counter");

// Both instruments have exactly one right answer.
export function photoReadingIsRight(instrument, typed, truth) {
  const value = Number(String(typed ?? "").trim());
  if (!Number.isFinite(value)) return false;
  return value === truth;
}

// What to say when the reading does not match the instrument, without handing over the answer.
export function photoReadingHint(instrument, truth) {
  if (instrument === "counter") {
    return `The counter shows ${truth}. That is how many bubbles left the plant in three minutes: type the whole number.`;
  }
  return "Look again: read the number on the rule where the lamp is standing.";
}

// The rate the paper asks for: bubbles in three minutes, given per minute. One decimal, because a
// repeat does not always divide exactly.
export function rateOf(bubbles) {
  if (!Number.isFinite(bubbles)) return null;
  return Math.round((bubbles / (COUNT_SECONDS / 60)) * 10) / 10;
}

// A row per distance, in distance order, with the readings the student kept.
export function photoTableRows(trials = []) {
  const byDistance = new Map();
  for (const t of trials) {
    if (!byDistance.has(t.distanceCm)) byDistance.set(t.distanceCm, []);
    byDistance.get(t.distanceCm).push(t);
  }
  return [...byDistance.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([distanceCm, readings]) => {
      const mean = photoMeanOf(readings);
      return {
        distanceCm,
        readings: [...readings].sort((a, b) => a.attempt - b.attempt),
        mean,
        rate: rateOf(mean),
      };
    });
}

// The mean of the readings the student kept.
export function photoMeanOf(readings = []) {
  const kept = readings.filter((r) => !r.excluded && Number.isFinite(r.bubbles));
  if (!kept.length) return null;
  const total = kept.reduce((sum, r) => sum + r.bubbles, 0);
  return Math.round((total / kept.length) * 10) / 10;
}

// The plateau: the two nearest distances whose rates are within 5% of each other. That is where
// light has stopped being the factor that limits the rate, which is the thing this experiment is
// for. Returns null until the student has run two close distances.
export function plateauOf(trials = []) {
  const rows = photoTableRows(trials).filter((r) => r.rate !== null);
  for (let i = 1; i < rows.length; i += 1) {
    const near = rows[i - 1];
    const far = rows[i];
    const highest = Math.max(near.rate, far.rate);
    if (highest <= 0) continue;
    if (Math.abs(near.rate - far.rate) / highest <= 0.05) return { near, far };
  }
  return null;
}

// The two readings that disagree with the anomaly, used to offer the exclusion in the student's
// own words.
export function photoAnomalyAt(trials = []) {
  const byDistance = new Map();
  for (const t of trials) {
    if (t.excluded || !Number.isFinite(t.bubbles)) continue;
    if (!byDistance.has(t.distanceCm)) byDistance.set(t.distanceCm, []);
    byDistance.get(t.distanceCm).push(t);
  }
  for (const [distanceCm, readings] of byDistance) {
    if (readings.length < 3) continue;
    const sorted = [...readings].sort((a, b) => a.bubbles - b.bubbles);
    const lowest = sorted[0];
    const rest = sorted.slice(1);
    const restMean = rest.reduce((s, r) => s + r.bubbles, 0) / rest.length;
    // A fifth below the others is a reading that does not fit, whatever the distance: the counter
    // missed a stretch of bubbles. Scaled, so a far distance with a small count still shows it.
    if (restMean - lowest.bubbles > restMean * 0.2) return { distanceCm, reading: lowest, others: rest };
  }
  return null;
}

// What the student has left to do.
export function photoNextTask(trials = []) {
  const distances = new Set(trials.map((t) => t.distanceCm));
  if (!trials.length) return "Set a distance and run your first trial.";
  if (![...distances].some((d) => d <= NEAR_DISTANCE)) {
    return `Run a trial at ${DISTANCES[0]} cm. Something different happens when the lamp is close.`;
  }
  if (distances.size < MIN_PLANNED_DISTANCES) {
    return "Run a trial at another distance. You need at least four to see the pattern.";
  }
  // The plateau is the point of the experiment and the exit question is asked on it, so it has to
  // be in his own readings before he finishes: two near distances at the same rate.
  if (!plateauOf(trials)) {
    return `Move the lamp closer: run ${DISTANCES[0]} cm as well. Your rate has to stop rising before you can say what limits it.`;
  }
  if (!hasRepeatedDistance(trials)) {
    return "Repeat one of your distances. A repeat tells you whether your reading is reliable.";
  }
  return "You have enough readings. Answer the two questions to finish.";
}

// One distance read three times, so the student has met a repeat and the mean of a repeat.
export const hasRepeatedDistance = (trials = []) => {
  const counts = new Map();
  for (const t of trials) counts.set(t.distanceCm, (counts.get(t.distanceCm) ?? 0) + 1);
  return [...counts.values()].some((c) => c >= 3);
};

export const photoCanFinish = (trials = []) => {
  const distances = new Set(trials.map((t) => t.distanceCm));
  return (
    distances.size >= MIN_PLANNED_DISTANCES &&
    [...distances].some((d) => d <= NEAR_DISTANCE) &&
    Boolean(plateauOf(trials)) &&
    hasRepeatedDistance(trials)
  );
};

// The accepted answers this experiment writes itself, marked for the teacher's review. The bank
// question's own accepted answers come from the question row and are not written here.
export const PHOTO_ANSWER_REVIEW = [
  {
    id: "independent",
    where: "Step 1, what will you change",
    accepted: ["light intensity (the distance of the lamp)"],
    markedForReview: true,
  },
  {
    id: "dependent",
    where: "Step 2, what will you measure",
    accepted: ["the number of bubbles of oxygen in three minutes"],
    markedForReview: true,
  },
  {
    id: "constants",
    where: "Step 3, what will you keep the same",
    accepted: ["temperature", "carbon dioxide concentration", "the plant", "the time", "the lamp"],
    markedForReview: true,
  },
  {
    id: "distances",
    where: "Step 1, which distances to test",
    accepted: ["at least four of 80, 100, 120, 140, 160, 180 and 200 cm, including 80 or 100 cm"],
    markedForReview: true,
  },
  {
    id: "plateau",
    where: "Exit question 1, what the plateau means",
    accepted: ["another factor, such as carbon dioxide concentration or temperature, is now limiting"],
    markedForReview: true,
  },
];
