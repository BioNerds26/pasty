// src/lib/transpiration.js
//
// The fifth virtual lab: transpiration, timed with a potometer and a fan. Pure on purpose (no React,
// no Supabase), so the flow and the numbers can be tested without a browser.
//
// EVERY NUMBER THIS FILE PRODUCES IS SIMULATED. The page says so wherever a reading appears.
//
// The five readings are Cambridge's own, from 0610/63 Oct/Nov 2023 Q2(b), Table 2.1: the distance the
// air bubble moved in five minutes at five wind speeds. The table the student builds here is the
// table that paper prints, so a student who later meets the question finds his own work in it.
//
// What this lab adds to the kit that the others do not have: a scale read in millimetres, a rate
// derived from a distance and a fixed time, and one reading that falls where the pattern says it
// should rise. That last one is the point of the lab: a reading that breaks the pattern is not
// automatically a mistake, and dropping it needs a reason.

export const TRANSPIRATION_EXPERIMENT = {
  id: "transpiration",
  title: "Transpiration and wind",
  path: "/experiments/transpiration",
  // The same paper the readings come from. The row is not in the bank yet, so the id is deliberately
  // null and the lab ends at its results with the plain line the ending already prints.
  anchor: {
    questionId: null,
    code: "0610/63 Oct/Nov 2023 Q2(b)",
  },
  bankQuestionCode: "0610/63 Oct/Nov 2023 Q2(b)",
};

// What the bench holds fixed. These are the constants the paper's own mark scheme accepts when it
// asks which factors were kept the same.
export const TRANSPIRATION_CONSTANTS = [
  { id: "temp", label: "Room", value: "25 °C" },
  { id: "humidity", label: "Humidity", value: "60%" },
  { id: "leaves", label: "Leaves", value: "same" },
  { id: "time", label: "Run", value: "5 min" },
];

// The one variable. Wind speed in km per hour, the fan on the bench set to each in turn.
export const WIND_SPEEDS = [0, 10, 20, 30, 50];

// Cambridge's own readings: the distance the air bubble moved in five minutes, in millimetres.
const SIMULATED_DISTANCE = {
  0: 4.5,
  10: 13.0,
  20: 23.0,
  30: 26.5,
  50: 15.5,
};

export const RUN_MINUTES = 5;

export const WHAT_YOU_DO =
  "You are changing the wind speed from the fan. You are measuring how far the air bubble moves along the ruler in five minutes, and from that distance and the time you work out the rate of water uptake.";
export const WHY_IT_IS_FAIR =
  "Everything else stays the same in every run: the room at 25 °C, the humidity at 60%, the same number of leaves on the shoot, and the same five minutes on the stopwatch.";

// One reading per wind speed. Deterministic, so the same run always gives the same number, and the
// scale reads to half a millimetre, which is what the paper's ruler allows.
export function readingFor(speed) {
  const distance = SIMULATED_DISTANCE[speed];
  if (!Number.isFinite(distance)) return { error: true, speed, distance: null, minutes: RUN_MINUTES };
  return { error: false, speed, distance, minutes: RUN_MINUTES };
}

// The distance on the ruler, as the student sees it: one decimal place, in millimetres.
export function distanceDisplay(mm) {
  return Number.isFinite(mm) ? `${mm.toFixed(1)} mm` : "—";
}

// The rate of water uptake: the distance over the five minutes, to one decimal place.
export function ratePerMinute(distance, minutes = RUN_MINUTES) {
  if (!Number.isFinite(distance) || !Number.isFinite(minutes) || minutes <= 0) return null;
  return Math.round((distance / minutes) * 10 + 1e-9) / 10;
}

export function rateDisplay(rate) {
  return Number.isFinite(rate) ? `${rate.toFixed(1)} mm/min` : "—";
}

// Reading the ruler is a tap, not typing: the truth and three distances a student could plausibly
// read off the same scale, in ascending order so the right one is not always in the same place.
export function rulerChoices(truth) {
  if (!Number.isFinite(truth)) return [];
  const picked = [truth];
  for (const delta of [1.0, -1.0, 2.5, -2.5, 0.5, -0.5]) {
    const value = Math.round((truth + delta) * 10) / 10;
    if (value <= 0 || picked.includes(value)) continue;
    picked.push(value);
    if (picked.length === 4) break;
  }
  return picked.sort((a, b) => a - b);
}

export function rulerHint(truth, tapped) {
  if (truth === tapped) return "";
  return `The bubble reached ${distanceDisplay(truth)}. You tapped ${distanceDisplay(tapped)}: read the meniscus of the bubble against the scale, and count the small divisions, not just the numbered ones.`;
}

// One row per wind speed, in wind-speed order. A reading the student left out stays in the table,
// struck through, so the decision remains visible; it is out of the graph and out of the estimate.
export function tableRows(readings = []) {
  return [...readings]
    .sort((a, b) => a.speed - b.speed)
    .map((r) => ({
      ...r,
      rate: ratePerMinute(r.distance, r.minutes ?? RUN_MINUTES),
    }));
}

// The rows the graph and the estimate are drawn from.
export const keptRows = (rows = []) => rows.filter((r) => !r.excluded && Number.isFinite(r.distance));

// The reading that does not fit: the last wind speed gives a shorter distance than the one before it,
// so the pattern rises and then falls. The student decides whether to keep it. The page never decides
// for him, and it never calls it an error, because it is not one.
export function fallsAtEnd(rows = []) {
  const kept = keptRows(rows);
  if (kept.length < 2) return false;
  return kept[kept.length - 1].distance < kept[kept.length - 2].distance;
}

// What the falling reading means, once the student has kept it: the rate has a maximum, and past it
// more wind stops helping. Written out because the student has to be able to say why.
export function fallLine(rows = []) {
  const kept = keptRows(rows);
  if (!fallsAtEnd(kept)) return "";
  const last = kept[kept.length - 1];
  const before = kept[kept.length - 2];
  return `The last reading, ${distanceDisplay(last.distance)} at ${last.speed} km/h, is lower than ${distanceDisplay(before.distance)} at ${before.speed} km/h. That is not a mistake: it is the top of the curve. Past a certain wind speed the shoot loses water faster than it can take it up, so it closes its stomata and the loss slows down.`;
}

// The paper's own task: read a value off the graph. Straight-line interpolation between the two
// readings that straddle the wind speed, which is what a student does with a ruler on the grid.
export function estimateAt(rows = [], speed = 15) {
  const kept = keptRows(rows).filter((r) => Number.isFinite(r.distance));
  for (let i = 1; i < kept.length; i += 1) {
    const a = kept[i - 1];
    const b = kept[i];
    if (a.speed <= speed && b.speed >= speed && b.speed !== a.speed) {
      const span = b.speed - a.speed;
      const value = a.distance + ((b.distance - a.distance) * (speed - a.speed)) / span;
      return Math.round(value * 10 + 1e-9) / 10;
    }
  }
  return null;
}

// Three values a student could read off his own graph, one of which is the straight read.
export function estimateChoices(truth) {
  if (!Number.isFinite(truth)) return [];
  return [Math.round((truth - 1.5) * 10) / 10, truth, Math.round((truth + 3.5) * 10) / 10];
}

export function estimateLine(rows = [], speed = 15) {
  const value = estimateAt(rows, speed);
  if (!Number.isFinite(value)) return "";
  return `At ${speed} km/h the graph reads ${distanceDisplay(value)} in five minutes: go up from ${speed} on the wind axis to your line, then across to the distance axis.`;
}

// The paper's question needs three readings and no more: with three there is a graph, and the rest is
// the student's time.
export const enoughForQuestion = (readings = []) => readings.length >= 3;

// The answers this experiment writes itself, marked for the teacher's review. The bank question's own
// accepted answers come from the question row and are not written here.
export const ANSWER_REVIEW = [
  {
    id: "variables",
    where: "The constants bar and the opening sentences",
    accepted: [
      "changing wind speed; measuring the distance the air bubble moves in five minutes; temperature, humidity, number of leaves and time kept the same",
    ],
    markedForReview: true,
  },
  {
    id: "rate",
    where: "The rate column",
    accepted: ["distance moved divided by the five minutes, in mm per minute, to one decimal place"],
    markedForReview: true,
  },
  {
    id: "fall",
    where: "The reading that does not fit",
    accepted: [
      "the reading is kept: the rate has a maximum, and above it the shoot loses water faster than it can take it up, so the stomata close and loss slows",
    ],
    markedForReview: true,
  },
  {
    id: "estimate",
    where: "The value read off the graph at 15 km/h",
    accepted: ["read across from the line at 15 km/h, about 18 mm, with the reading shown on the graph"],
    markedForReview: true,
  },
];
