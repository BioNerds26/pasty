// src/features/defs/transpirationLab.js
//
// The fifth virtual lab. The key is the one place the flag is named: the page, the door card and the
// hub all read it from here.
import { defineFeature } from "../../lib/featureRegistry.js";

export const TRANSPIRATION_LAB = defineFeature({
  key: "transpiration_lab",
  name: "Virtual lab: transpiration and wind",
  description:
    "The Paper 6 potometer experiment: a fan at five wind speeds, the air bubble timed along a ruler in five minutes, the rate of water uptake worked out, and the value at 15 km/h read off the student's own graph.",
});
