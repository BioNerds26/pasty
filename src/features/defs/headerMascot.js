// src/features/defs/headerMascot.js
//
// Dodo, in the header band. src/lib/mascot.js holds her routes and her entry; this is only her
// switch.
import { defineFeature } from "../../lib/featureRegistry.js";

export const HEADER_MASCOT = defineFeature({
  key: "header_mascot",
  name: "Dodo in the header",
  description:
    "Dodo walks out from behind the wordmark once, turns to face the student, waves, blinks and hops, then rests. She lives in the header band only, so she never covers the question, the timer or the answer box.",
});
