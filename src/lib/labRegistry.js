// src/lib/labRegistry.js
//
// The Lab as one list: every experiment, what it promises, how long it takes, the Paper 6 skill it
// drills, the bank question it ends in, and the switch that opens it. The hub page
// (src/pages/Experiments.jsx) reads this, so adding an experiment is one entry here plus its
// definition file, not another page.
//
// A lab is not permission: each entry names the feature key that switches it, and the hub asks that
// switch before it draws the card.
import { ENZYME_LAB } from "../features/defs/enzymeLab.js";
import { FOOD_LAB } from "../features/defs/foodTestsLab.js";
import { OSMOSIS_LAB } from "../features/defs/osmosisLab.js";
import { PHOTOSYNTHESIS_LAB } from "../features/defs/photosynthesisLab.js";
import { RESPIRATION_LAB } from "../features/defs/respirationLab.js";
import { TRANSPIRATION_LAB } from "../features/defs/transpirationLab.js";
import { EXPERIMENT } from "./experiments.js";
import { FOOD_EXPERIMENT } from "./foodTests.js";
import { OSMOSIS_EXPERIMENT } from "./osmosis.js";
import { PHOTO_EXPERIMENT } from "./photosynthesis.js";
import { RESPIRATION_EXPERIMENT } from "./respiration.js";
import { TRANSPIRATION_EXPERIMENT } from "./transpiration.js";

export const LAB_REGISTRY = [
  {
    key: ENZYME_LAB.key,
    path: EXPERIMENT.path,
    title: EXPERIMENT.title,
    promise: "Set the water bath, time the iodine, and see why 60 °C stops it.",
    still: "enzyme",
    minutes: 10,
    skill: "Variables, and a rate from your own readings",
    anchor: EXPERIMENT.bankQuestionCode,
  },
  {
    key: OSMOSIS_LAB.key,
    path: OSMOSIS_EXPERIMENT.path,
    title: OSMOSIS_EXPERIMENT.title,
    promise: "Weigh a potato cylinder before and after, and find the concentration where nothing moves.",
    still: "osmosis",
    minutes: 12,
    skill: "Two readings per trial, a percentage change, and a value read off a graph",
    anchor: OSMOSIS_EXPERIMENT.bankQuestionCode,
  },
  {
    key: FOOD_LAB.key,
    path: FOOD_EXPERIMENT.path,
    title: FOOD_EXPERIMENT.title,
    promise: "Test four unknowns with four reagents, read the colour, and say what each one contains.",
    still: "food",
    minutes: 10,
    skill: "Choosing the reagent, reading a colour, and turning it into a conclusion",
    anchor: FOOD_EXPERIMENT.bankQuestionCode,
  },
  {
    key: TRANSPIRATION_LAB.key,
    path: TRANSPIRATION_EXPERIMENT.path,
    title: TRANSPIRATION_EXPERIMENT.title,
    promise: "Set the fan, time the air bubble, and find the wind speed where the rate turns down.",
    still: "transpiration",
    minutes: 12,
    skill: "Reading a scale in millimetres, a rate from a distance and a time, and a reading that breaks the pattern",
    anchor: TRANSPIRATION_EXPERIMENT.bankQuestionCode,
  },
  {
    key: RESPIRATION_LAB.key,
    path: RESPIRATION_EXPERIMENT.path,
    title: RESPIRATION_EXPERIMENT.title,
    promise: "Seal living seeds and boiled seeds over indicator, and read what the colour says.",
    still: "respiration",
    minutes: 10,
    skill: "A colour over time, and a control that has to be there for the colour to mean anything",
    anchor: RESPIRATION_EXPERIMENT.bankQuestionCode,
  },
  {
    key: PHOTOSYNTHESIS_LAB.key,
    path: PHOTO_EXPERIMENT.path,
    title: PHOTO_EXPERIMENT.title,
    promise: "Move the lamp, count the bubbles, and find where the rate stops rising.",
    still: "photosynthesis",
    minutes: 10,
    skill: "Counting over time, and a limiting factor",
    anchor: PHOTO_EXPERIMENT.bankQuestionCode,
  },
];

export function labByKey(key) {
  return LAB_REGISTRY.find((lab) => lab.key === key) ?? null;
}

// The labs this visitor may open, given the switch views in the same order as the keys.
//
// This exists because the hub used to do `features.filter(f => f.visible).map(f => f.key)` and
// `useFeature` does not return a key at all, so every key came back undefined and the hub showed no
// labs to anybody, admin or student, whatever the switches said. A pure function can be tested with
// the shapes the hook actually returns; a component cannot.
export function openLabs(keys = [], features = []) {
  const open = new Set(keys.filter((key, index) => Boolean(features[index]?.visible)));
  return LAB_REGISTRY.filter((lab) => open.has(lab.key));
}
