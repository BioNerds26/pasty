// src/lib/mascot.js
//
// The header owl. Everything that decides whether it appears lives in this one file: the flag key,
// the pages it may appear on, the once-per-page-load entry guard and the reduced-motion check.
// The switch itself is a row in public.feature_flags, the same table the two virtual labs use
// (src/lib/featureStates.js), so turning the owl on for students is a click in Admin -> Switches,
// not a deploy.

import { HEADER_MASCOT } from "../features/defs/headerMascot.js";

// The flag key comes from her declaration (src/features/defs/headerMascot.js), so the key is
// written once for the page, the switch and the panel alike.
export const MASCOT_FEATURE = HEADER_MASCOT.key;

// She has a name, so nothing user-facing calls her "owl" or "mascot": the label, the tooltip and
// the greeting all say Dodo.
export const MASCOT_NAME = "Dodo";

// One line, and a greeting rather than a pitch. A face that sells is worse than no face.
export const MASCOT_GREETING = "Hi!";

// ---------- where it may appear ----------
// The home page plus the five pages the navbar links to. Everything else is out, and a question
// session is the reason this is an allowlist rather than a blocklist: new question-shaped screens
// are excluded by default instead of being forgotten.
//   out  /practice/session   the question screen and the results it shows when the session ends
//   out  /try                guest practice, a question screen too
//   out  /welcome-challenge  the first-run challenge, same shape
//   out  /report             a results screen
//   out  /admin and /admin/* the admin panel
//   out  the experiment pages, which are their own screens
export const MASCOT_ROUTES = ["/", "/dashboard", "/practice", "/revision", "/plan", "/profile"];

// Pure: no flag, no browser. Kept separate so the rule can be tested without a build.
export function mascotRouteAllows(pathname = "") {
  const clean = String(pathname).split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
  return MASCOT_ROUTES.includes(clean);
}

// ---------- the entry plays once per page load ----------
// A route change unmounts and remounts the header, and the owl must not walk in again when a
// student moves from the dashboard to practice. The guard is module state, so it survives every
// remount for as long as the tab is open, and starts clean on a reload.
export function createEntryGuard() {
  let played = false;
  return {
    take() {
      if (played) return false;
      played = true;
      return true;
    },
    reset() {
      played = false;
    },
    get played() {
      return played;
    },
  };
}

export const mascotEntry = createEntryGuard();

// ---------- motion ----------
// A device that asks for less motion gets the owl already standing beside the logo: no walk in,
// no hop, nothing travelling across the screen. The CSS honours the same query, so this is the
// belt to its braces.
export function mascotPrefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}
