// src/lib/featureStates.js
//
// The three states a switch can be in, the words for them, and the one rule for who sees what.
// Pure on purpose (no React, no Supabase) so the rule can be tested: the states live in
// public.feature_flags (supabase/migrations/2026-12-17_13_feature-flags.sql), the features
// themselves are declared in src/features/defs/, and this file joins the two.
//
// A feature is in one of three states:
//   off      nobody sees it, admins included
//   admins   only an admin sees it, so it can be tried on the real site
//   everyone every student sees it
//
// Two rules keep anything from reaching a student by accident:
//   - a declared feature with no row in the table, or a row with an unreadable value, is at
//     'admins';
//   - a feature this build does not declare is at 'off', whatever the table says about it, so a
//     flag nobody declared, or a row left behind by an older build, cannot open anything.
import { isFeatureDeclared } from "./featureRegistry.js";

export const FEATURE_STATES = ["off", "admins", "everyone"];

export const FEATURE_STATE_LABELS = {
  off: "Off",
  admins: "Admins only",
  everyone: "Everyone",
};

export const FEATURE_STATE_HINTS = {
  off: "Nobody sees it, not even you.",
  admins: "You can open it on the real site. Students cannot.",
  everyone: "Every student sees it.",
};

// The state in plain words, shown next to the buttons so nobody has to read a control to know
// where a feature stands.
export const FEATURE_STATE_WORDS = {
  off: "Off",
  admins: "On for you only",
  everyone: "On for everyone",
};

// The control reads as two buttons rather than a state to decode: one that moves the feature on
// (try it, or on for everyone) and one that switches it off. Never more than two, so the choice at
// a glance is "on or off", not "which of three pills is lit".
export function featureActions(state) {
  const s = normalizeState(state);
  if (s === "off") {
    return [
      { to: "admins", label: "Try it", hint: "Only you can open it" },
      { to: "everyone", label: "Turn on for everyone", hint: "Every student sees it" },
    ];
  }
  if (s === "admins") {
    return [
      { to: "everyone", label: "Turn on for everyone", hint: "Every student sees it" },
      { to: "off", label: "Switch it off", hint: "Nobody sees it, not even you" },
    ];
  }
  return [
    { to: "admins", label: "Back to you only", hint: "Students lose access" },
    { to: "off", label: "Switch it off", hint: "Nobody sees it, not even you" },
  ];
}

export const isFeatureState = (value) => FEATURE_STATES.includes(value);

// An unknown or empty value is treated as the safe default, never as "everyone".
export const normalizeState = (value) => (isFeatureState(value) ? value : "admins");

// Who may open a feature that is in this state.
export function isFeatureVisible(state, isAdmin) {
  const s = normalizeState(state);
  if (s === "everyone") return true;
  if (s === "admins") return Boolean(isAdmin);
  return false;
}

// Where a feature stands, given what the table said. No row and an unreadable value both land on
// 'admins' for a declared feature, and a feature the build does not declare is off for everyone.
export function resolveFeatureState({ declared, tableState }) {
  if (!declared) return "off";
  return normalizeState(tableState);
}

// The one answer a screen needs: where the feature stands and whether this person may open it.
// `useFeature` is a thin React wrapper around this, so the rule is tested here, not in a component.
export function featureView({ key, tableState, isAdmin, declared }) {
  const isDeclared = declared === undefined ? isFeatureDeclared(key) : Boolean(declared);
  const state = resolveFeatureState({ declared: isDeclared, tableState });
  return { key, state, declared: isDeclared, visible: isDeclared && isFeatureVisible(state, isAdmin) };
}

// The rows the admin page shows: every feature this build declares, in name order, with whatever
// the table says on top of it. A declared feature with no row is listed at 'admins', so a feature
// that was just written already has a switch to press.
export function mergeFeatures(rows = [], features = []) {
  const rowByKey = new Map();
  for (const row of rows ?? []) if (row?.key) rowByKey.set(row.key, row);

  return features
    .map((def) => {
      const row = rowByKey.get(def.key);
      return {
        key: def.key,
        name: (row?.name ?? "").trim() || def.name,
        description: row?.description ?? def.description,
        state: normalizeState(row?.state),
        declared: true,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Rows in the table for keys this build does not declare. They are not switches: nothing reads
// them, and they are kept apart from the list so an old row is never shown as a live control.
export function undeclaredFeatureRows(rows = [], features = []) {
  const declared = new Set(features.map((f) => f.key));
  return (rows ?? []).filter((row) => row?.key && !declared.has(row.key));
}
