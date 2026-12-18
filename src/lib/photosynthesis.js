// src/lib/photosynthesis.js
//
// The second virtual lab: photosynthesis and light, Paper 6 style. Pure on purpose (no React, no
// Supabase), so the flow can be tested without a browser.
//
// EVERY NUMBER THIS FILE PRODUCES IS SIMULATED. The page says so wherever a reading appears.
//
// The simulated readings are Cambridge's own, from 0610/62 Oct/Nov 2020 Q2(b): an aquatic plant in
// water, a lamp at different distances, the bubbles of oxygen counted in three minutes, and the
// rate given per minute. A student who later meets that paper finds his own table in it.
//
// The shape is the one the owner asked for after using the first lab: the experiment teaches, it
// does not quiz. There is one screen, the bench is on it, the student moves the lamp and runs it,
// reads the counter by tapping the number he read, and the table and graph fill themselves. There
// is one question at the end, and it is the real paper's.
//
// This experiment is not switched on here. It is a row in public.feature_flags (key
// "photosynthesis_lab"), managed from Admin -> Test features, and it starts at Admins only.

export const PHOTO_EXPERIMENT = {
  id: "photosynthesis",
  title: "Photosynthesis and light",
  path: "/experiments/photosynthesis",
  // 0610/62 Oct/Nov 2020 Q2(b)(i): 309 bubbles in three minutes at 120 cm, so 103 bubbles per
  // minute. It is the same skill the bench has just made the student do, in Cambridge's words.
  anchor: {
    questionId: "ce158d22-159f-4341-8c43-9c9408fd71b4",
    code: "0610/62 Oct/Nov 2020 Q2(b)(i)",
  },
  bankQuestionId: "ce158d22-159f-4341-8c43-9c9408fd71b4",
  bankQuestionCode: "0610/62 Oct/Nov 2020 Q2(b)(i)",
};

// What the bench holds fixed. The bar shows these the whole time: they are the "everything else
// stays the same" that makes it a fair test, said as information rather than asked as a question.
export const PHOTO_CONSTANTS = [
  { id: "temperature", label: "Temp", value: "25 °C" },
  { id: "co2", label: "CO₂", value: "1%" },
  { id: "plant", label: "", value: "Elodea" },
  { id: "time", label: "Time", value: "3 min" },
  { id: "lamp", label: "Lamp", value: "60 W" },
];

// The distances the lamp can stand at, in cm. These are the paper's own set: 80 to 200 cm.
export const DISTANCES = [80, 100, 120, 140, 160, 180, 200];
export const COUNT_SECONDS = 180;
// The rate has to stop rising somewhere, or there is no plateau to see. It stops at the near end.
export const NEAR_DISTANCE = 100;

// The two sentences under the bench. Information, not a question.
export const WHAT_YOU_DO =
  "You are changing the light: how far the lamp stands from the plant. You are measuring the oxygen bubbles the plant gives off in three minutes.";
export const WHY_IT_IS_FAIR =
  "Everything else stays the same in every trial, the temperature, the carbon dioxide, the plant, the time and the lamp itself, and that is what makes it a fair test.";

// The bubbles counted in three minutes. Cambridge's numbers, from 0610/62 Oct/Nov 2020 Q2(b)(ii):
// the rate stays level while the lamp is close and then falls away as it is moved back.
const SIMULATED_BUBBLES = { 80: 312, 100: 312, 120: 309, 140: 264, 160: 162, 180: 96, 200: 57 };

// One reading per (distance, attempt). Deterministic, so the same trial always gives the same
// number: a second run at the same distance is a close repeat, which is what a repeat is for.
export function photoReadingFor(distanceCm, attempt) {
  const base = SIMULATED_BUBBLES[distanceCm];
  if (!Number.isFinite(base)) return { bubbles: null, error: true };
  if (attempt === 2) return { bubbles: base + 3, error: false };
  if (attempt >= 3) return { bubbles: base + 4, error: false };
  return { bubbles: base, error: false };
}

// Reading the counter is a tap, not typing: the truth and three numbers a student could plausibly
// read off the same display. Always the same four for the same count, in ascending order so the
// right answer is not always in the same place.
export function photoCounterChoices(bubbles) {
  if (!Number.isFinite(bubbles)) return [];
  const digits = String(bubbles).split("");
  const seen = new Set([bubbles]);
  const distractors = [];

  // A number a student could read off the same display: same number of digits, so no leading zero
  // and nothing that is not on the screen.
  const offer = (next) => {
    const number = Number(next.join(""));
    if (!Number.isFinite(number) || seen.has(number)) return;
    if (String(number).length !== digits.length) return;
    seen.add(number);
    distractors.push(number);
  };

  // the digits swapped, then each digit read one too high and one too low, in order
  if (digits[0] !== digits[1]) {
    const swapped = [...digits];
    [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
    offer(swapped);
  }
  for (const delta of [1, -1]) {
    for (let i = digits.length - 1; i >= 0; i -= 1) {
      const next = [...digits];
      next[i] = String((Number(next[i]) + delta + 10) % 10);
      offer(next);
    }
  }

  // three misreadings beside the count he read, then the four in ascending order
  return [bubbles, ...distractors.slice(0, 3)].sort((a, b) => a - b);
}

const ORDINALS = ["first", "second", "third", "fourth"];

// Why the number he tapped is not the one on the display, without simply saying "wrong".
export function photoCounterHint(truth, tapped) {
  const a = String(truth);
  const b = String(tapped);
  if (a === b) return "";
  if (a.length !== b.length) {
    return `The counter reads ${truth}. You tapped ${tapped}: count the digits on the display.`;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return `The counter reads ${truth}. You tapped ${tapped}: the ${ORDINALS[i] ?? "next"} digit is ${a[i]}, not ${b[i]}.`;
    }
  }
  return `The counter reads ${truth}, not ${tapped}.`;
}

// The rate the paper asks for: bubbles in three minutes, given per minute.
export function rateOf(bubbles) {
  if (!Number.isFinite(bubbles)) return null;
  return Math.round((bubbles / (COUNT_SECONDS / 60)) * 10) / 10;
}

// The mean of the readings the student kept.
export function photoMeanOf(readings = []) {
  const kept = readings.filter((r) => Number.isFinite(r.bubbles));
  if (!kept.length) return null;
  const total = kept.reduce((sum, r) => sum + r.bubbles, 0);
  return Math.round((total / kept.length) * 10) / 10;
}

// A row per distance, in distance order, with the rate worked out. The table builds itself from
// this, which is what "the table fills itself" means.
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

// The one line the graph says when the plateau appears, so the student does not have to work out
// what a level stretch means. This replaces the old exit question about the plateau.
export function photoPlateauLine(plateau) {
  if (!plateau?.near || !plateau?.far) return "";
  const rate = plateau.near.rate;
  return `Your rate stopped rising: ${rate} bubbles per minute at ${plateau.near.distanceCm} cm and again at ${plateau.far.distanceCm} cm. Close in, light is no longer what limits the plant; the carbon dioxide concentration or the temperature is.`;
}

// The paper's question needs one reading and no more: it is a question about the apparatus, not
// about his numbers, and gating it behind a third trial only made him run a trial he did not want.
export const enoughForQuestion = (trials = []) => trials.length >= 1;

// The accepted answers this experiment writes itself, marked for the teacher's review. The bank
// question's own accepted answers come from the question row and are not written here.
export const PHOTO_ANSWER_REVIEW = [
  {
    id: "opening",
    where: "The two sentences under the bench",
    accepted: [
      "changing the light (the distance of the lamp), measuring the bubbles of oxygen in three minutes, everything else held",
    ],
    markedForReview: true,
  },
  {
    id: "counter",
    where: "The four numbers offered when the counter stops",
    accepted: ["the count the display shows, with three plausible misreadings beside it"],
    markedForReview: true,
  },
  {
    id: "plateau",
    where: "The line on the graph when the rate stops rising",
    accepted: ["another factor, such as carbon dioxide concentration or temperature, is now limiting"],
    markedForReview: true,
  },
];
