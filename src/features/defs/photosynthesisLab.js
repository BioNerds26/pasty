// src/features/defs/photosynthesisLab.js
//
// The second virtual lab.
import { defineFeature } from "../../lib/featureRegistry.js";

export const PHOTOSYNTHESIS_LAB = defineFeature({
  key: "photosynthesis_lab",
  name: "Virtual lab: photosynthesis and light",
  description:
    "The Paper 6 experiment: the student moves the lamp, counts the bubbles of oxygen and finds the plateau on his own graph.",
});
