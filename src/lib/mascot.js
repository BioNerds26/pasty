// src/lib/mascot.js
//
// The header owl. Everything that decides whether it appears, what it may do on the page it is
// on, and what it is allowed to say lives in this one file: the flag key, the page lists, the
// once-per-page-load entry guard, the reduced-motion check, the reaction bus and the one-line
// bubble. The switch itself is a row in public.feature_flags, the same table the two virtual labs
// use (src/lib/featureStates.js), so turning the owl on for students is a click in Admin ->
// Switches, not a deploy.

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
// session used to be the example: it is the reason this was an allowlist rather than a blocklist.
//
// She now appears on the question screen too, because that is the only place a right or wrong
// answer happens, but in "quiet" mode: she reacts and never speaks, and she never takes a tap that
// was meant for an answer. The two lists below are the whole rule.
//   out  /try                guest practice, no account and no flag
//   out  /welcome-challenge  the first-run challenge
//   out  /report             a results screen
//   out  /admin and /admin/* the admin panel
//   out  the experiment pages, which are their own screens
export const MASCOT_ROUTES = ["/", "/dashboard", "/practice", "/revision", "/plan", "/profile"];

// Pages where she reacts but never opens her mouth: the question screen, where anything she said
// would sit on top of the work.
export const MASCOT_QUIET_ROUTES = ["/practice/session"];

function cleanPath(pathname = "") {
  return String(pathname).split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
}

// Pure: no flag, no browser. Kept separate so the rule can be tested without a build.
export function mascotRouteAllows(pathname = "") {
  return MASCOT_ROUTES.includes(cleanPath(pathname));
}

// "full"  she stands in the header, reacts to a tap and may say one useful line
// "quiet" she stands in the header and reacts, and says nothing
// "off"   she is not on this page at all
export function mascotRouteMode(pathname = "") {
  const clean = cleanPath(pathname);
  if (MASCOT_ROUTES.includes(clean)) return "full";
  if (MASCOT_QUIET_ROUTES.includes(clean)) return "quiet";
  return "off";
}

// Everything that decides whether she is on the page, in one answer: the switch and the page list.
// Pure, so a page that draws something around her (the dashboard's bubble tail points at her beak)
// asks the same rule she obeys instead of keeping a second copy of it.
export function mascotStateFor(visible = false, pathname = "") {
  const mode = mascotRouteMode(pathname);
  return { show: Boolean(visible) && mode !== "off", quiet: mode === "quiet", mode };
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
// no hop, no tilt, nothing travelling across the screen. The CSS honours the same query, so this
// is the belt to its braces.
export function mascotPrefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

// ---------- the reaction bus ----------
// A right or wrong answer happens inside the question card, three screens away from the header,
// so it is published here rather than passed down through props. Nothing on the page depends on
// a listener being mounted: a signal with nobody listening is dropped.
export const MASCOT_SIGNALS = {
  correct: "correct", // one right answer: a hop
  wrong: "wrong", // one wrong or partly right answer: a head tilt
  break: "break", // a long session: a yawn and a suggestion
};

const listeners = new Set();

export function mascotSignal(type, detail = {}) {
  for (const listener of [...listeners]) {
    try {
      listener(type, detail);
    } catch {
      // A broken listener must never break the question the student is answering.
    }
  }
}

export function onMascotSignal(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Five right answers in a row is the point where a hop stops being an acknowledgement and a
// little dance is earned. The count is kept by the session, not here.
export const MASCOT_DANCE_RUN = 5;

// A session counts as long after this many minutes, and she suggests a break once every
// MASCOT_BREAK_EVERY minutes after that. Minutes are counted from when the session opened.
export const MASCOT_BREAK_MINUTES = 45;
export const MASCOT_BREAK_EVERY = 20;

export function mascotBreakText(minutes) {
  const m = Math.max(1, Math.round(Number(minutes) || MASCOT_BREAK_MINUTES));
  return `${m} minutes in. Take five, then the next set.`;
}

// ---------- what she is allowed to say ----------
// One sentence, and only if it is true for this student right now. Her job is the hardest question
// a student has - "what should I revise now?" - so the sentence names the chapter weakestChapter()
// in src/lib/nextStudy.js names, the same one the dashboard's chapter card and the Plan page name
// (see src/lib/mascotFacts.js for what is read and why revision_plans is not), and says how many
// questions in it are still not put right. One button, no list and no choice.
//
// If nothing in the data is weak, she falls back to the questions whose last answer was missed.
// If there is nothing true at all - no answers yet - she returns null, says nothing, and only
// reacts. A mascot that invents a fact about a student's progress is worse than a silent one.
export function mascotLine(facts) {
  if (!facts || !facts.attempts) return null;

  const weak = facts.weak;
  if (weak?.title) {
    const fix = Number(weak.toFix) || 0;
    const tail =
      fix > 0 ? ` ${fix} ${fix === 1 ? "question" : "questions"} there to fix.` : "";
    return {
      text: `${weak.title} is your weakest, ${weak.accuracy}%.${tail}`,
      cta: "Practise it",
      href: `/practice/session?mode=classified&topic=${weak.topicId}`,
    };
  }

  const missed = Number(facts.missed) || 0;
  if (missed >= 3) {
    return {
      text: `${missed} questions you missed are waiting.`,
      cta: "Fix them",
      href: "/practice/session?mode=wrong",
    };
  }

  return null;
}
