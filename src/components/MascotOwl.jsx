// src/components/MascotOwl.jsx
//
// Dodo, in the header: one sprite strip, stepped by CSS, sitting in the header's own row beside
// the wordmark. She walks out from behind the brand block once, stops, turns to face the student,
// waves, blinks and hops, then rests on the idle frame.
//
// Three rules decide whether she is on the page at all, and all three live in src/lib/mascot.js:
// the header_mascot switch, the page allowlist, and the once-per-page-load guard. This component
// only reads them.
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

import { useFeature } from "../lib/features";
import { MASCOT_FEATURE, MASCOT_GREETING, MASCOT_NAME, mascotEntry, mascotRouteAllows } from "../lib/mascot";
import { cx } from "../lib/utils";

// When the wave lands inside the entry timeline: after the walk (2.5s), the settle (0.2s), the
// turn (0.24s) and the pause before it (0.13s). The bubble is a timer, not a second animation, so
// it can never fall out of step with the sprite.
const GREET_AT_MS = 3070;
const GREET_FOR_MS = 1250;

export default function MascotOwl() {
  const { pathname } = useLocation();
  const { visible } = useFeature(MASCOT_FEATURE);
  const show = visible && mascotRouteAllows(pathname);
  const [entry, setEntry] = useState(false);
  const [greeting, setGreeting] = useState(false);

  // The guard is taken once per page load. A second mount inside the same page load leaves her
  // standing still instead of walking in again.
  useEffect(() => {
    if (!show || entry) return;
    if (!mascotEntry.take()) return;
    setEntry(true);
  }, [show, entry]);

  // The greeting rides on the entry: it appears as she waves and is gone before she hops.
  useEffect(() => {
    if (!entry) return;
    const on = setTimeout(() => setGreeting(true), GREET_AT_MS);
    const off = setTimeout(() => setGreeting(false), GREET_AT_MS + GREET_FOR_MS);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [entry]);

  if (!show) return null;

  return (
    <div
      className={cx("mascot", entry && "mascot--entry")}
      role="img"
      aria-label={MASCOT_NAME}
      title={MASCOT_NAME}
    >
      <span className="mascot__clip">
        <span className="mascot__rig">
          <span className="mascot__shadow" />
          <span className="mascot__sprite" />
        </span>
      </span>
      {greeting && (
        <span className="mascot__bubble" aria-hidden="true">
          {MASCOT_GREETING}
        </span>
      )}
      <span className="sr-only" role="status">
        {greeting ? `Hi, I am ${MASCOT_NAME}` : ""}
      </span>
    </div>
  );
}
