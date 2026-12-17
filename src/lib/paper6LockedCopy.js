// src/lib/paper6LockedCopy.js
//
// The words on the panel a free student sees where the Paper 6 skills would be, in one place.
//
// Ruling (December 2026): anything not yet open to students is labelled IN TESTING, from
// src/lib/statusLabels.js, which the lab door uses too. So the panel carries that label, one line
// saying what the student does in it, and nothing else: no date, no promise, and nothing that says
// an upgrade unlocks it. Whether Paper 6 opens free, opens as Pro,
// or stays shut is the owner's decision, and the panel must not make it for him.
//
// tests/paper6LockedPanel.test.mjs holds that line: it fails if a promise word ("Pro", "soon", a
// year, "upgrade") comes back into these strings.

export const PAPER_6_LOCKED_COPY = {
  title: "Paper 6 practice",
  body: "The practical paper, grouped by skill instead of by chapter: pick drawing, and the set is all drawing questions.",
};
