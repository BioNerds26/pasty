// src/lib/labPrediction.js
//
// The first beat of every lab: one multiple-choice prediction, fifteen seconds, not marked.
//
// He agreed to it as the opening state of every lab and the first beat of every Dodo script. The
// rule that matters most is the one about being wrong: a student's very first act in a lab is a
// guess, and a guess that is marked wrong opens the lab on a failure. So nothing here says whether
// he was right until the run is over. isPredictionRight() exists for the results screen and for
// nothing else, and the component never calls it while the lab is running.
//
// Pure on purpose (no React), so the wording and the answer can be checked without a browser.

export const PREDICTION_SECONDS = 15;

const PREDICTIONS = {
  enzyme_lab: {
    question: "As the water bath goes from 10 °C to 60 °C, what happens to the time the starch takes to disappear?",
    options: [
      "It keeps getting shorter",
      "It gets shorter, then longer",
      "It keeps getting longer",
      "It stays about the same",
    ],
    answerIndex: 1,
    // Said at the end, in the student's own terms, once the graph is on screen.
    revealed: "The time got shorter up to 40 °C and longer after it, because the enzyme loses its shape.",
  },
  photosynthesis_lab: {
    question: "As the lamp moves further from the plant, what happens to the number of bubbles a minute?",
    options: [
      "It keeps falling",
      "It falls, then stops changing",
      "It keeps rising",
      "It stays about the same",
    ],
    answerIndex: 1,
    revealed: "The count fell and then levelled off, because light stops being the thing that limits it.",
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
  return right ? `You predicted it. ${prediction.revealed}` : `Not what you predicted. ${prediction.revealed}`;
}
