// src/lib/labProgress.js
//
// Has this student run this lab at least once?
//
// It matters because of one of his rules: the hook poses the question and the full explanation opens
// once the student has actually run the experiment. Until then the hook is a hook, and a student who
// can read the whole thing before touching the bench has no reason to touch the bench.
//
// Kept in localStorage rather than in the database on purpose: it is a reading aid, not a record of
// work, and if it is lost the only cost is that a student sees the hook again.
const keyFor = (labKey) => `pasty.lab.ran.${labKey}`;

export function hasRunLab(labKey) {
  try {
    return localStorage.getItem(keyFor(labKey)) === "1";
  } catch {
    // Private mode, or storage disabled: fall back to "not yet", which is the safe direction.
    return false;
  }
}

export function markLabRun(labKey) {
  try {
    localStorage.setItem(keyFor(labKey), "1");
  } catch {
    // Nothing to do: the lab still works, it just will not remember across a reload.
  }
}
