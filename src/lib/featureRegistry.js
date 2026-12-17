// src/lib/featureRegistry.js
//
// The one rule for feature switches: a feature has a switch because a file in src/features/defs/
// declares it, and for no other reason.
//
// Adding a feature is one file, and nothing else:
//
//   // src/features/defs/whatever.js
//   import { defineFeature } from "../../lib/featureRegistry.js";
//   export const WHATEVER = defineFeature({
//     key: "whatever",
//     name: "Whatever it is, in the words the teacher reads",
//     description: "One sentence on what it does.",
//   });
//
// src/features/index.js picks that file up with import.meta.glob, so the switch appears in
// Admin -> Switches at "On for you only" without anything else being edited, and the feature
// reads its own state with useFeature(WHATEVER.key).
//
// This file is pure (no React, no Supabase, no Vite glob) so the rules can be tested in node.

// Lowercase words joined by underscores: the key is also a primary key in public.feature_flags.
export const FEATURE_KEY_PATTERN = /^[a-z][a-z0-9_]*$/;
const MAX_KEY_LENGTH = 64;

const declarations = new Map();

// Throws on a declaration a person would have to fix. defineFeature below turns the throw into a
// marker instead, so one broken file cannot take the whole site down: the test suite imports
// every file in src/features/defs/ and fails on it before it can be merged.
export function validateFeature(def = {}) {
  const key = String(def.key ?? "").trim();
  if (!key) throw new Error("a feature needs a key");
  if (key.length > MAX_KEY_LENGTH || !FEATURE_KEY_PATTERN.test(key)) {
    throw new Error(`"${key}" must be lowercase letters, digits and underscores, starting with a letter`);
  }
  const name = String(def.name ?? "").trim();
  if (!name) throw new Error(`"${key}" needs a name: it is the line the teacher reads in the panel`);
  return { key, name, description: String(def.description ?? "").trim() };
}

// A declaration carries no state of its own. The state lives in public.feature_flags, and a
// declared feature with no row there is admin-only until someone presses its switch.
export function defineFeature(def = {}) {
  try {
    const { key, name, description } = validateFeature(def);
    return Object.freeze({ __feature: true, key, name, description, state: "admins" });
  } catch (e) {
    return Object.freeze({ __feature: false, __invalid: e.message });
  }
}

export function registerFeature(def) {
  if (!def || def.__feature !== true) {
    throw new Error("registerFeature: pass the result of defineFeature()");
  }
  const existing = declarations.get(def.key);
  if (existing) {
    // Two declarations for one key is a mistake. The first wins, so the panel cannot show two
    // names for one switch depending on the order the files happen to load in.
    if (existing.name !== def.name) {
      console.error(`feature declaration: "${def.key}" is declared twice, keeping "${existing.name}"`);
    }
    return existing;
  }
  declarations.set(def.key, def);
  return def;
}

export function registerFeatures(defs = []) {
  for (const def of defs) registerFeature(def);
  return listFeatures();
}

export function listFeatures() {
  return [...declarations.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function getFeature(key) {
  return declarations.get(key) ?? null;
}

export function isFeatureDeclared(key) {
  return declarations.has(key);
}

// Tests only: start from an empty registry.
export function clearFeatures() {
  declarations.clear();
}
