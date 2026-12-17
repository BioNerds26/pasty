// src/features/defs/enzymeLab.js
//
// The first virtual lab. The key is the one place the flag is named: the page and the panel both
// read it from here.
import { defineFeature } from "../../lib/featureRegistry.js";

export const ENZYME_LAB = defineFeature({
  key: "enzyme_lab",
  name: "Virtual lab: enzyme and temperature",
  description:
    "The Paper 6 experiment on one screen: the student sets the temperature, taps the instruments to read them, meets a reading that does not fit and builds the table and the graph from his own numbers.",
});
