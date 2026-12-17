// src/features/index.js
//
// Loads every declaration in src/features/defs/ and hands them to the registry. This is the only
// file that knows declarations exist as files, and nobody edits it: a new feature is a new file
// beside the others.
//
// import.meta.glob is a build-time list, so the switch list is fixed at build time and no network
// read decides which features exist. A file that fails validation is skipped and named in the
// console; it never becomes a switch that looks pressable and does nothing.
import { registerFeatures } from "../lib/featureRegistry.js";

const modules = import.meta.glob("./defs/*.js", { eager: true });

const declared = [];
for (const [path, module] of Object.entries(modules)) {
  for (const value of Object.values(module)) {
    if (value && value.__feature === true) {
      declared.push(value);
    } else if (value && value.__invalid) {
      console.error(`feature declaration ${path}: ${value.__invalid}`);
    }
  }
}

export const FEATURES = registerFeatures(declared);
