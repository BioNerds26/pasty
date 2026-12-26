// src/features/defs/foodTestsLab.js
//
// The fourth virtual lab. The key is the one place the flag is named: the page, the door card and the
// hub all read it from here.
import { defineFeature } from "../../lib/featureRegistry.js";

export const FOOD_LAB = defineFeature({
  key: "food_tests_lab",
  name: "Virtual lab: food tests",
  description:
    "The Paper 6 food tests: four samples tested with iodine, Benedict's, Biuret and ethanol, the colour read off the tube, and a grid whose last column is the conclusion.",
});
