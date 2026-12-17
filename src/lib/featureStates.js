// src/lib/featureStates.js
//
// The switches for features that are still being tested, and the rule for who sees one.
// Pure on purpose (no React, no Supabase) so the rule can be tested: the table that holds the
// switches is public.feature_flags, created by supabase/migrations/2026-12-17_13_feature-flags.sql.
//
// A feature is in one of three states:
//   off      nobody sees it, admins included
//   admins   only an admin sees it, so it can be tried on the real site
//   everyone every student sees it
//
// Anything new starts at 'admins'. A missing row, a missing table or an unreadable value falls
// back to the same place, so no feature ever reaches a student by accident.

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

// The features this build knows about. The table overrides the state; this is what the site
// falls back to before the migration has been run.
export const FEATURE_DEFAULTS = {
  enzyme_lab: {
    key: "enzyme_lab",
    name: "Virtual lab: enzyme and temperature",
    description:
      "The Paper 6 experiment: the student changes the temperature, reads the iodine tube and answers a question on his own readings.",
    state: "admins",
  },
  header_mascot: {
    key: "header_mascot",
    name: "Dodo in the header",
    description:
      "Dodo walks out from behind the wordmark once, turns to face the student, waves, blinks and hops, then rests. She lives in the header band only, so she never covers the question, the timer or the answer box.",
    state: "admins",
  },
  photosynthesis_lab: {
    key: "photosynthesis_lab",
    name: "Virtual lab: photosynthesis and light",
    description:
      "The Paper 6 experiment: the student moves the lamp, counts the bubbles of oxygen and finds the plateau on his own graph.",
    state: "admins",
  },
};

export const isFeatureState = (value) => FEATURE_STATES.includes(value);

// An unknown or empty value is treated as the safe default, never as "everyone".
export const normalizeState = (value) => (isFeatureState(value) ? value : "admins");

// Who may open a feature in this state.
export function isFeatureVisible(state, isAdmin) {
  const s = normalizeState(state);
  if (s === "everyone") return true;
  if (s === "admins") return Boolean(isAdmin);
  return false;
}

// The rows the admin page shows: everything the build knows about, with whatever the table says
// on top. A row for a feature this build does not know about is kept, so an older row is not
// silently dropped from the list.
export function mergeFeatures(rows = []) {
  const merged = { ...FEATURE_DEFAULTS };
  for (const row of rows) {
    if (!row?.key) continue;
    const fallback = merged[row.key] ?? { key: row.key, name: row.key, description: "" };
    merged[row.key] = {
      ...fallback,
      name: row.name || fallback.name,
      description: row.description ?? fallback.description,
      state: normalizeState(row.state),
    };
  }
  return Object.values(merged).sort((a, b) => a.name.localeCompare(b.name));
}
