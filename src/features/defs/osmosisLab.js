// src/features/defs/osmosisLab.js
//
// The third virtual lab. The key is the one place the flag is named: the page, the door card and the
// hub all read it from here.
import { defineFeature } from "../../lib/featureRegistry.js";

export const OSMOSIS_LAB = defineFeature({
  key: "osmosis_lab",
  name: "Virtual lab: osmosis and sucrose",
  description:
    "The Paper 6 osmosis experiment: potato cylinders weighed before and after six sucrose concentrations, the percentage change calculated, and the isotonic point read off the student's own graph.",
});
