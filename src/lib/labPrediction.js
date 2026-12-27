// src/lib/labPrediction.js
//
// The first beat of every lab: one multiple-choice prediction, three options, one tap.
//
// The owner's ruling on it, after using the first build: a fifteen-second countdown was too long for
// a single unmarked tap. It is one question and three options, and the whole beat is the tap, about
// two seconds. So there is no clock here and nothing to wait for: the component advances on the tap
// and offers a way past it, and nothing on the page is gated by the answer.
//
// The rule that matters most is the one about being wrong: a student's very first act in a lab is a
// guess, and a guess that is marked wrong opens the lab on a failure. So nothing here says whether
// he was right until the run is over. isPredictionRight() exists for the results screen and for
// nothing else, and the component never calls it while the lab is running.
//
// The question is in English, like the rest of the lab, and it uses the syllabus term: "Biuret
// solution", "indicator", "limiting factor", "sucrose solution". The owner set that rule on 27
// December 2026: the student meets the word he will see on the question paper.
//
// Pure on purpose (no React), so the wording and the answer can be checked without a browser.

export const PREDICTION_OPTIONS = 3;

const PREDICTIONS = {
  enzyme_lab: {
    question: "From 10 to 60 °C, what happens to the time it takes the starch to disappear?",
    options: ["It keeps falling", "It falls and then rises", "It keeps rising"],
    answerIndex: 1,
    // Said at the end, in the student's own terms, once the graph is on screen.
    revealed: "The time fell up to 40 °C and then rose, because the enzyme loses its shape.",
  },
  osmosis_lab: {
    question: "If we put a piece of potato in concentrated sucrose solution, what happens to its mass?",
    options: ["It goes up", "It goes down", "It stays the same"],
    answerIndex: 1,
    revealed: "The mass went down, because water left the potato by osmosis.",
  },
  food_tests_lab: {
    question: "If a sample contains protein, what colour does Biuret solution give?",
    options: ["Purple", "Blue", "Blue-black"],
    answerIndex: 0,
    revealed: "Biuret gives purple with protein, and stays blue if there is no protein.",
  },
  transpiration_lab: {
    question: "If we raise the wind speed from 0 to 50, how does the bubble in the tube move?",
    options: ["It moves faster all the way", "It moves faster and then slows down", "Wind speed does not affect it"],
    answerIndex: 1,
    revealed: "The bubble moves faster up to a point, and then slows down, because the shoot loses water faster than it can replace it, so the stomata close.",
  },
  respiration_lab: {
    question: "The tube with living seeds is sealed with indicator. After thirty minutes, what colour will it be?",
    options: ["It stays as it is", "It turns yellow", "It turns blue"],
    answerIndex: 1,
    revealed: "Living seeds respire and give out carbon dioxide, so the indicator moves towards yellow. Boiled seeds do not respire, so their tube stays as it is.",
  },
  photosynthesis_lab: {
    question: "As the lamp moves further away, what happens to the number of bubbles per minute?",
    options: ["It keeps falling", "It falls and then levels off", "It keeps rising"],
    answerIndex: 1,
    revealed: "The count fell and then stopped, because light was no longer the limiting factor.",
  },
};

export function predictionFor(labKey) {
  return PREDICTIONS[labKey] ?? null;
}

// The results screen is the only caller. Nothing in the running lab asks this question.
export function isPredictionRight(labKey, choiceIndex) {
  const prediction = predictionFor(labKey);
  if (!prediction || !Number.isInteger(choiceIndex)) return null;
  return choiceIndex === prediction.answerIndex;
}

// What the results screen says about a prediction, in one line, whatever the student chose.
export function predictionLine(labKey, choiceIndex) {
  const prediction = predictionFor(labKey);
  if (!prediction) return "";
  const right = isPredictionRight(labKey, choiceIndex);
  if (right === null) return prediction.revealed;
  return right ? `Your prediction was right. ${prediction.revealed}` : `That is not what you predicted. ${prediction.revealed}`;
}
