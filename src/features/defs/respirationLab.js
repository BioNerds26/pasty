// src/features/defs/respirationLab.js
//
// The sixth virtual lab. The key is the one place the flag is named: the page, the door card and the
// hub all read it from here.
import { defineFeature } from "../../lib/featureRegistry.js";

export const RESPIRATION_LAB = defineFeature({
  key: "respiration_lab",
  name: "Virtual lab: respiration in seeds",
  description:
    "The Paper 6 respiration experiment: hydrogencarbonate indicator over living seeds and over boiled seeds, the colour read at set times, and the boiled tube standing as the control.",
});
