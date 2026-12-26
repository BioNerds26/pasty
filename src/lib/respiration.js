// src/lib/respiration.js
//
// The sixth virtual lab: respiration in seeds, watched as a colour. Pure on purpose (no React, no
// Supabase), so the flow and the colours can be tested without a browser.
//
// This lab is the one that has no numbers at all. The plan asks for it because Paper 6 keeps asking
// students to read a colour that changes over time and to say what the change means, and because the
// control in this experiment is the one students get wrong most often: seeds boiled to kill them,
// which respire no more.
//
// THE COLOURS ARE SIMULATED. The page says so. What is not simulated is the indicator: hydrogen-
// carbonate indicator is purple with little carbon dioxide, turns red then orange as it rises, and
// yellow when there is a lot, which is the standard school version of the test.

export const RESPIRATION_EXPERIMENT = {
  id: "respiration",
  title: "Respiration in seeds",
  path: "/experiments/respiration",
  // The paper's respiration practical is not in the bank yet, and its exact code is not confirmed, so
  // the id is null and the code says only what the question is about. Nothing is invented to fill it.
  anchor: {
    questionId: null,
    code: "0610 Paper 6 · respiration practical",
  },
  bankQuestionCode: "0610 Paper 6 · respiration practical",
};

// The two tubes. One holds living seeds, the other the same seeds boiled: dead, so the comparison is
// the whole experiment.
export const TUBES = [
  { id: "A", label: "Tube A", seeds: "living seeds" },
  { id: "B", label: "Tube B", seeds: "boiled seeds", control: true },
];

// The times the student looks. Minutes from sealing the tube.
export const TIMES = [0, 10, 20, 30];

// The indicator, in the order it moves as carbon dioxide builds up.
export const INDICATOR = ["purple", "red", "orange", "yellow"];

// What each tube reads at each time. The living seeds turn the indicator yellow by thirty minutes;
// the boiled seeds do nothing, because they are not respiring.
const SIMULATED_COLOUR = {
  A: { 0: "purple", 10: "red", 20: "orange", 30: "yellow" },
  B: { 0: "purple", 10: "purple", 20: "purple", 30: "purple" },
};

export const WHAT_YOU_DO =
  "You are watching the indicator in two tubes: one over living seeds, one over seeds that were boiled. You are reading the colour at set times and saying what the change means.";
export const WHY_IT_IS_FAIR =
  "Both tubes hold the same seeds, the same indicator and the same air, and both are sealed at the same moment. The only difference is whether the seeds are alive.";

export function colourFor(tubeId, minute) {
  const tube = SIMULATED_COLOUR[tubeId];
  if (!tube) return null;
  return tube[minute] ?? null;
}

// Three colours a student could plausibly see, in the order the indicator moves, so the right one is
// not always in the same place.
export function colourChoices(tubeId, minute) {
  const truth = colourFor(tubeId, minute);
  if (!truth) return [];
  const index = INDICATOR.indexOf(truth);
  const picked = new Set([truth]);
  for (const offset of [1, -1, 2, -2]) {
    const next = INDICATOR[index + offset];
    if (next) picked.add(next);
    if (picked.size === 3) break;
  }
  return INDICATOR.filter((colour) => picked.has(colour));
}

// What a colour means for one tube at one time.
export function conclusionFor(tubeId, minute) {
  const colour = colourFor(tubeId, minute);
  if (!colour) return "";
  if (colour === "purple") return "no carbon dioxide released yet";
  if (colour === "yellow") return "carbon dioxide released";
  return "carbon dioxide being released";
}

// One row per time, with the colour of both tubes and what each one means.
export function tableRows(readings = []) {
  return [...readings]
    .sort((a, b) => a.minute - b.minute)
    .map((r) => ({
      ...r,
      colourA: r.colourA ?? colourFor("A", r.minute),
      colourB: r.colourB ?? colourFor("B", r.minute),
      conclusionA: conclusionFor("A", r.minute),
      conclusionB: conclusionFor("B", r.minute),
    }));
}

// The control's job: if tube B stays purple all the way, the colour in A came from the living seeds
// and not from the indicator, the air or the tube.
export function controlClean(readings = []) {
  const rows = readings.filter((r) => Number.isFinite(r.minute));
  if (rows.length === 0) return false;
  return rows.every((r) => colourFor("B", r.minute) === "purple");
}

export function controlLine(readings = []) {
  if (readings.length === 0) return "";
  if (!controlClean(readings)) {
    return "Tube B changed colour, and it should not have: boiled seeds do not respire. Something else in the tube is releasing carbon dioxide.";
  }
  return "Tube B stayed purple: boiled seeds do not respire, so the colour in tube A came from the living seeds.";
}

// The experiment needs two times, because one colour on its own is not a change.
export const enoughForQuestion = (readings = []) => readings.length >= 2;

export const ANSWER_REVIEW = [
  {
    id: "indicator",
    where: "The indicator and its colours",
    accepted: [
      "hydrogencarbonate indicator: purple with little carbon dioxide, red then orange as it rises, yellow when there is a lot",
    ],
    markedForReview: true,
  },
  {
    id: "control",
    where: "Tube B, the boiled seeds",
    accepted: ["boiled seeds are dead and do not respire, so they show the colour is not caused by the indicator alone"],
    markedForReview: true,
  },
  {
    id: "respiration",
    where: "What the colour says",
    accepted: ["the seeds respire, releasing carbon dioxide, which turns the indicator towards yellow"],
    markedForReview: true,
  },
  {
    id: "anchor",
    where: "The question at the end",
    accepted: ["the exact Paper 6 code for this practical is not confirmed yet; the row id is null until it is"],
    markedForReview: true,
  },
];
