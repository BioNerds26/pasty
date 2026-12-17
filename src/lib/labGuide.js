// src/lib/labGuide.js
//
// Whether a student has seen the lab's first-run guide. Kept on the device, per student: the guide
// is a first-run thing, not a flag on the account, and it has to survive a reload on the phone he
// is holding. The ? button replays it either way, so a lost key costs nothing.
const key = (userId) => `pasty-lab-guide:${userId || "anon"}`;

export function guideSeen(userId) {
  try {
    return localStorage.getItem(key(userId)) === "seen";
  } catch {
    return false;
  }
}

export function markGuideSeen(userId) {
  try {
    localStorage.setItem(key(userId), "seen");
  } catch {
    // private mode, full storage: the guide simply shows again next time
  }
}
