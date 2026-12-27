// src/lib/labScript.js
//
// Dodo's words, as data, for every lab: the 80-second hook that opens the experiment, and the
// explanation that unlocks after the first run.
//
// The slot ships before the film exists: the script is written while the experiment is fresh, which
// is when it will be any good, and the page renders it as text with the timings. When the film
// arrives it goes in the same slot by filling videoUrl here, and nothing else changes.
//
// Two rules the hook keeps, both from the plan: it poses the question and does not answer it, and it
// never explains the method, because the measured effect of a walkthrough is that students then
// follow the walkthrough instead of the experiment. The explanation is the film allowed to answer,
// and it only exists after the first attempt.
//
// THE VOICE, set by the owner on 27 December 2026: English, in the words the student meets in the
// paper. These are Cambridge IGCSE experiments and the student works in English, so the hook, the
// explanation, the prediction and the reveal are all written in British English, with the syllabus
// term wherever the syllabus has one: "indicator", "reagent", "Benedict's solution", "iodine
// solution", "starch", "sucrose". Nothing is translated into another language and nothing is
// transliterated: the word in the script is the word printed on the question paper.
//
// SUPERSEDED, recorded so it is not quoted back: the earlier rule was Egyptian Arabic for the
// sentence and English for the scientific term, and each beat carried a `terms` line under the
// spoken words. Both went on 27 December 2026 with the English rewrite; a beat is now one English
// sentence and nothing else.
//
// The first beat lands inside the two-second entry: the prediction tap hands over at 0 s, so the
// opening line is on screen as the slot appears rather than after a pause.

export const DODO_SCRIPTS = {
  enzyme_lab: {
    title: "Why the enzyme stops working at 60 °C",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-4s",
        line: "A water bath, one test tube and a stopwatch. That is the whole experiment.",
      },
      {
        at: "4-18s",
        line: "We put starch with the enzyme at six temperatures, and time how long the starch takes to disappear. Ten, twenty, up to sixty.",
      },
      {
        at: "18-32s",
        line: "Before you started, you made a prediction. I am not telling you if it was right or wrong. That is what the bench is for.",
      },
      {
        at: "32-52s",
        line: "Watch one thing. At first, the higher the temperature, the shorter the time. Then, at one point, it changes.",
      },
      {
        at: "52-68s",
        line: "You will find one reading that is not like the others. That is not a mistake in the experiment. That is the experiment being honest with you.",
      },
      {
        at: "68-80s",
        line: "Go on, run it, read the stopwatch yourself, and see whether your prediction survives.",
      },
    ],
  },
  osmosis_lab: {
    title: "Why the potato gains and loses mass",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-4s",
        line: "Potato, six beakers of sucrose, and a balance. That is the whole experiment.",
      },
      {
        at: "4-18s",
        line: "We cut the potato into cylinders 2 cm long, weigh each one, and leave it for an hour in a different sucrose concentration.",
      },
      {
        at: "18-32s",
        line: "You made your prediction. I am not telling you if it was right or wrong.",
      },
      {
        at: "32-52s",
        line: "Look at the mass. In the beaker of water, the potato takes in water and its mass goes up. In the concentrated sucrose, it loses water and its mass goes down.",
      },
      {
        at: "52-68s",
        line: "And at one concentration in the middle, the mass does not change. That is the one we are looking for.",
      },
      {
        at: "68-80s",
        line: "Go on, run it, read the balance yourself, and see whether your prediction survives.",
      },
    ],
  },
  food_tests_lab: {
    title: "Why each reagent gives a different colour",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-4s",
        line: "Four samples, four reagents, and a few test tubes. That is the whole experiment.",
      },
      {
        at: "4-18s",
        line: "We test each sample for four things: starch, reducing sugar, protein and lipid. Each one has its own reagent.",
      },
      {
        at: "18-32s",
        line: "You made your prediction. I am not telling you if it was right or wrong.",
      },
      {
        at: "32-52s",
        line: "Each reagent gives a different colour when it finds the thing it is looking for. The colour is the answer.",
      },
      {
        at: "52-68s",
        line: "And one reagent needs a hot water bath. If you forget it, the colour will not come.",
      },
      {
        at: "68-80s",
        line: "Go on, test it, read the colour yourself, and see whether your prediction survives.",
      },
    ],
  },
  transpiration_lab: {
    title: "Why the bubble speeds up and then slows down",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-8s",
        line: "Air is moving past this shoot, and the faster the air moves, the more water leaves the leaves.",
      },
      {
        at: "8-24s",
        line: "The shoot holds water in the tube, and every drop that leaves the leaf pulls water along behind it, so the bubble moves.",
      },
      {
        at: "24-40s",
        line: "The distance the bubble moves in five minutes is our measurement, and from that we work out the rate.",
      },
      {
        at: "40-58s",
        line: "Five minutes, the same shoot, the same room: temperature and humidity stay the same. The only variable is wind speed.",
      },
      {
        at: "58-72s",
        line: "You will see the graph go up, and at a high speed it comes down. That fall is not a mistake, and it is what we look at later.",
      },
      {
        at: "72-80s",
        line: "Come on, let's switch the fan on.",
      },
    ],
  },
  photosynthesis_lab: {
    title: "Why the count stops falling",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-4s",
        line: "A lamp, a beaker with pondweed in it, and something to count with.",
      },
      {
        at: "4-18s",
        line: "We move the lamp away, 20 cm at a time, and count the bubbles coming off the plant in three minutes.",
      },
      {
        at: "18-30s",
        line: "You made your prediction before we started. I am not telling you if it was right or wrong.",
      },
      {
        at: "30-50s",
        line: "Watch the count as the lamp moves away. The numbers fall, and then they stop falling.",
      },
      {
        at: "50-68s",
        line: "At that point, something other than light is holding the rate back. Your graph is what will show you where.",
      },
      {
        at: "68-80s",
        line: "Move the lamp. Count. And see whether your prediction survives.",
      },
    ],
  },
  respiration_lab: {
    title: "Why one tube changes colour and the other does not",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-10s",
        line: "Two sealed tubes in front of you, with the same seeds and the same indicator. Only one of them will change colour.",
      },
      {
        at: "10-28s",
        line: "The seeds are alive, and everything alive respires. Respiration gives out carbon dioxide, and that gas is what does something to the indicator.",
      },
      {
        at: "28-46s",
        line: "The other tube has the same seeds, but boiled, so they are dead. They do not respire, so there is no carbon dioxide.",
      },
      {
        at: "46-64s",
        line: "So if the first tube changes and the second does not, what changed it was the living seeds, not the indicator and not the air.",
      },
      {
        at: "64-80s",
        line: "Let's read the colour every ten minutes and see where it gets to.",
      },
    ],
  },
};

export function scriptFor(labKey) {
  return DODO_SCRIPTS[labKey] ?? null;
}

// The second film: the explanation, which is a different job from the hook.
//
// The hook poses the question and refuses to answer it, because it plays before the bench. The
// explanation answers it, and it is only worth anything once the student has his own readings in
// front of him, so the slot does not exist before the first run. Same slot, same skip rule: the
// explanation is never a gate on the question either.
//
// DRAFT. Every line below was written by the agent that built the page, not by a teacher, and the
// enzyme explanation goes into the same review list as the rest of that lab's answers
// (docs/experiment-enzyme-temperature-review.md holds the rule). The owner reads it himself.
export const DODO_EXPLANATIONS = {
  enzyme_lab: {
    title: "Why the time stops falling",
    seconds: 95,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-8s",
        line: "You ran the water bath at six temperatures. Let's see what your table says.",
      },
      {
        at: "8-26s",
        line: "From ten to forty, every ten degrees took less time. The enzyme and the starch met each other more often, so the iodine solution went clear faster.",
      },
      {
        at: "26-44s",
        line: "Forty was the shortest time. That is the optimum: the temperature at which the enzyme works as fast as it can.",
      },
      {
        at: "44-66s",
        line: "After that the active site changed shape, so the starch no longer fits into it. Nothing gets broken down, and the iodine solution stays blue however long you wait. That is called denaturation, and if you cool it down again it does not come back.",
      },
      {
        at: "66-82s",
        line: "That is why the water bath has a thermostat: temperature is the thing you change, so it has to be the thing held steady.",
      },
      {
        at: "82-95s",
        line: "In the paper, that is a mark for the trend and a mark for saying the enzyme is denatured above the optimum.",
      },
    ],
  },
  osmosis_lab: {
    title: "Why the mass changed",
    seconds: 90,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-8s",
        line: "The mass went up in the weak solutions and down in the concentrated ones. Let's see why.",
      },
      {
        at: "8-30s",
        line: "In the beaker of water, or of weak sucrose, there is more water outside the potato than inside it, so water goes in by osmosis, and the mass goes up.",
      },
      {
        at: "30-50s",
        line: "In the concentrated sucrose it is the other way round: there is more water inside the potato, so it leaves, the cells lose turgor and shrink, and the mass goes down.",
      },
      {
        at: "50-70s",
        line: "The concentration where the mass stops changing is the isotonic point: the potato now has the same water potential as the solution. In this experiment it is about 0.25 mol/dm³.",
      },
      {
        at: "70-90s",
        line: "In the paper, there is a mark for working out the percentage change, a mark for reading the isotonic point off the graph, and a mark for saying that water moved by osmosis from a higher to a lower water potential.",
      },
    ],
  },
  food_tests_lab: {
    title: "What each colour means",
    seconds: 90,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-8s",
        line: "Every colour you saw means something. Let's go through them one by one.",
      },
      {
        at: "8-24s",
        line: "Iodine solution is brown-yellow, and it gives blue-black with starch. If there is no starch, it stays as it is.",
      },
      {
        at: "24-40s",
        line: "Benedict's solution is blue, and with heat it gives green, yellow, orange or brick-red, depending on how much reducing sugar there is. If there is none, it stays blue.",
      },
      {
        at: "40-56s",
        line: "Biuret is blue and gives purple with protein. And ethanol is clear and gives a milky emulsion with lipid.",
      },
      {
        at: "56-74s",
        line: "That is why the colour before the test matters as much as the colour after: it tells you the reagent is working. And we put a sample of distilled water on its own with them, with no food in it, so the reagent gives only its own colour. That is the control, and it shows you that the colour you saw on the sample came from the sample.",
      },
      {
        at: "74-90s",
        line: "In the paper, there is a mark for naming the reagent, a mark for both colours, and a mark for the conclusion. Not for a colour on its own.",
      },
    ],
  },
  transpiration_lab: {
    title: "Why the bubble speeds up and then slows down",
    seconds: 90,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-10s",
        line: "The graph went up at first, and then came down at the last point. The question now is: why?",
      },
      {
        at: "10-30s",
        line: "The more wind there is, the more water leaves the leaves, so the shoot pulls water out of the tube faster, and the bubble moves a greater distance.",
      },
      {
        at: "30-52s",
        line: "But at a very high speed, the shoot loses water faster than it can take it up, so the stomata close, and the water loss falls again.",
      },
      {
        at: "52-72s",
        line: "That is what it means for the rate to have a maximum: wind does not keep raising transpiration, and there is a point after which it falls.",
      },
      {
        at: "72-90s",
        line: "And in the paper, if you find a point that does not follow the trend, do not take it out until you find a reason. The last point has a reason, so it counts.",
      },
    ],
  },
  respiration_lab: {
    title: "The colour that tells the truth",
    seconds: 90,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-12s",
        line: "The first tube went from purple to red to orange to yellow. The second stayed purple, as it was.",
      },
      {
        at: "12-32s",
        line: "The indicator moves towards yellow as carbon dioxide increases, so that change means respiration is happening inside the tube.",
      },
      {
        at: "32-52s",
        line: "The second tube is the control: the same seeds, but boiled. If the indicator were changing on its own, both tubes would have changed.",
      },
      {
        at: "52-72s",
        line: "And in the paper, that control is worth marks. If you take the second tube away, the colour in the first no longer proves anything.",
      },
      {
        at: "72-90s",
        line: "And note this: respiration happens all the time, in the dark and in the light. A plant does both, respiration and photosynthesis, but respiration never stops.",
      },
    ],
  },
  photosynthesis_lab: {
    title: "Why the count stops falling",
    seconds: 90,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-8s",
        line: "Your count fell as the lamp moved away, and then it stopped falling. That second part is the important one.",
      },
      {
        at: "8-30s",
        line: "The further the lamp is, the less light reaches the pondweed, so photosynthesis slows, so there are fewer bubbles in three minutes. That is the part of the graph that falls.",
      },
      {
        at: "30-52s",
        line: "At the point where the count stopped, light was no longer the thing in short supply. Something else was holding the rate: carbon dioxide, or the temperature of the water.",
      },
      {
        at: "52-72s",
        line: "That is what a limiting factor means. The thing in short supply is what sets the rate, and adding anything else changes nothing until you deal with that one.",
      },
      {
        at: "72-90s",
        line: "Your graph is the evidence: the plateau is exactly the point where light stopped being the limit.",
      },
    ],
  },
};

export function explanationFor(labKey) {
  return DODO_EXPLANATIONS[labKey] ?? null;
}

// The explanation slot exists only after the first attempt.
export function explanationVisible(labKey, { ran = false } = {}) {
  return Boolean(explanationFor(labKey)) && Boolean(ran);
}

// Which lines the transcript shows.
//
// With a film in the slot, the film itself carries the whole script, so the transcript does too:
// hiding the words of a film the student may simply watch would make the page worse for a deaf
// student than for everyone else. With no film yet, the script is the hook and the hook rule
// applies unchanged: the opening line only, until the first run.
export function transcriptBeats(script, { hasFilm = false, unlocked = false } = {}) {
  if (!script) return [];
  if (hasFilm || unlocked) return script.beats;
  return script.beats.slice(0, 1);
}

// Which lines of the script a student may see in the stills-only body of the slot. Before the first
// run this is the hook's opening line and nothing else: the hook poses the question, and a hook that
// can be read in full before the bench is not a hook. After the first run the whole script is
// available.
export function visibleBeats(script, { unlocked = false, open = false } = {}) {
  if (!script) return [];
  // Locked is locked: "open" is the student's own toggle and it only exists once the run has happened,
  // so it must not be able to unlock the script.
  if (!unlocked) return script.beats.slice(0, 1);
  return open ? script.beats : [];
}
