// src/lib/labDoors.js
//
// The two virtual labs, as the student's door into them: what each one is called, the page it
// opens, and the one line that says what the student does in it. Pure on purpose (no React, no
// Supabase), so the list can be checked without a browser.
//
// A door is not permission. Each entry names the feature key that switches its lab, and the card
// that draws these (src/components/TheLab.jsx) asks that switch first: a lab that is off, or
// admin-only for a visitor who is not an admin, is not listed, and a card with nothing left in it
// is not drawn at all.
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

export const LAB_DOORS = [
  {
    key: ENZYME_LAB.key,
    path: EXPERIMENT.path,
    lab: EXPERIMENT.title,
    blurb: "Set the water bath, time the iodine, and see why 60 °C stops it.",
  },
  {
    key: OSMOSIS_LAB.key,
    path: OSMOSIS_EXPERIMENT.path,
    lab: OSMOSIS_EXPERIMENT.title,
    blurb: "Weigh a potato cylinder before and after, and find the concentration where nothing moves.",
  },
  {
    key: FOOD_LAB.key,
    path: FOOD_EXPERIMENT.path,
    lab: FOOD_EXPERIMENT.title,
    blurb: "Test four unknowns with four reagents, read the colour, and say what each one contains.",
  },
  {
    key: TRANSPIRATION_LAB.key,
    path: TRANSPIRATION_EXPERIMENT.path,
    lab: TRANSPIRATION_EXPERIMENT.title,
    blurb: "Set the fan, time the air bubble, and find the wind speed where the rate turns down.",
  },
  {
    key: RESPIRATION_LAB.key,
    path: RESPIRATION_EXPERIMENT.path,
    lab: RESPIRATION_EXPERIMENT.title,
    blurb: "Seal living seeds and boiled seeds over indicator, and read what the colour says.",
  },
  {
    key: PHOTOSYNTHESIS_LAB.key,
    path: PHOTO_EXPERIMENT.path,
    lab: PHOTO_EXPERIMENT.title,
    blurb: "Move the lamp, count the bubbles, and find where the rate stops rising.",
  },
];

export function doorByKey(key) {
  return LAB_DOORS.find((door) => door.key === key) ?? null;
}
