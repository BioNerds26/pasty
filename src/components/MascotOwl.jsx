// src/components/MascotOwl.jsx
//
// Dodo, in the header: one sprite strip, stepped by CSS, sitting in the header's own row beside
// the wordmark. She walks out from behind the brand block once, stops, turns to face the student,
// waves, blinks and hops, then rests on the idle frame.
//
// After the entry she is alive:
//   - a tap makes her look at you, blink and tilt her head, and (on a page with room) opens one
//     line of something true about this student, with a button that goes where it points;
//   - a right answer is a hop, a wrong one a head tilt, five in a row a little dance;
//   - a long session gets a yawn and an offer of a break;
//   - between all of that she blinks every few seconds so she reads as alive, not as an image.
//
// Three rules decide whether she is on the page at all, and all three live in src/lib/mascot.js:
// the header_mascot switch, the page list, and the once-per-page-load guard. Two more decide what
// she may do there: the quiet pages (react, never speak) and reduced motion (stand still).
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";

import { useAuth } from "../lib/auth";
import { useFeature } from "../lib/features";
import { loadMascotFacts } from "../lib/mascotFacts";
import {
  MASCOT_DANCE_RUN,
  MASCOT_FEATURE,
  MASCOT_GREETING,
  MASCOT_NAME,
  mascotBreakText,
  mascotEntry,
  mascotLine,
  mascotPrefersReducedMotion,
  mascotRouteMode,
  onMascotSignal,
} from "../lib/mascot";
import { cx } from "../lib/utils";

// When the wave lands inside the entry timeline: after the walk (2.5s), the settle (0.2s), the
// turn (0.24s) and the pause before it (0.13s). The bubble is a timer, not a second animation, so
// it can never fall out of step with the sprite.
const GREET_AT_MS = 3070;
const GREET_FOR_MS = 1250;

// How long each reaction owns the sprite. These match the CSS animation lengths; the timer is only
// what puts the resting frame back afterwards.
const POSE_MS = { look: 900, hop: 700, tilt: 800, dance: 1300, yawn: 1700 };

// A line about progress is worth reading, not worth pinning to the screen.
const CARD_MS = 9000;
const CARD_BREAK_MS = 12000;

// Whether Dodo draws on this screen, and in which mode. Exported so anything that draws something
// for her to say can ask whether there is anyone there to say it, instead of reading the same
// switch a second time and drifting from this answer.
export function useMascotState() {
  const { pathname } = useLocation();
  const { visible } = useFeature(MASCOT_FEATURE);
  const mode = mascotRouteMode(pathname);
  return { show: visible && mode !== "off", quiet: mode === "quiet" };
}

export default function MascotOwl() {
  const { board, answersVersion } = useAuth();
  const { show, quiet } = useMascotState();

  const [entry, setEntry] = useState(false);
  const [greeting, setGreeting] = useState(false);
  const [pose, setPose] = useState(null);
  const [poseSeq, setPoseSeq] = useState(0);
  const [blink, setBlink] = useState(false);
  const [card, setCard] = useState(null);
  const [reduced, setReduced] = useState(false);

  const poseTimer = useRef(null);
  const cardTimer = useRef(null);
  const facts = useRef({ loaded: false, line: null, loading: false });

  // A new account or a fresh set of saved answers means the old line is no longer true.
  useEffect(() => {
    facts.current = { loaded: false, line: null, loading: false };
  }, [board, answersVersion]);

  // Reduced motion is read once and then followed if the device changes its mind.
  useEffect(() => {
    setReduced(mascotPrefersReducedMotion());
    let mq;
    try {
      mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    } catch {
      return undefined;
    }
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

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

  const playPose = useCallback(
    (name) => {
      if (reduced) return;
      setPose(name);
      setPoseSeq((n) => n + 1);
      clearTimeout(poseTimer.current);
      poseTimer.current = setTimeout(() => setPose(null), POSE_MS[name] ?? 800);
    },
    [reduced]
  );

  const closeCard = useCallback(() => {
    clearTimeout(cardTimer.current);
    setCard(null);
  }, []);

  const openCard = useCallback((next, ms = CARD_MS) => {
    clearTimeout(cardTimer.current);
    setCard(next);
    cardTimer.current = setTimeout(() => setCard(null), ms);
  }, []);

  useEffect(() => () => {
    clearTimeout(poseTimer.current);
    clearTimeout(cardTimer.current);
  }, []);

  // Answers happen three screens away; they arrive here on the bus.
  useEffect(() => {
    if (!show) return undefined;
    return onMascotSignal((type, detail = {}) => {
      if (type === "correct") {
        playPose(Number(detail.run) >= MASCOT_DANCE_RUN ? "dance" : "hop");
        return;
      }
      if (type === "wrong") {
        playPose("tilt");
        return;
      }
      if (type === "break") {
        playPose("yawn");
        // The one thing she says on a question screen: a break is an action, not a fact about
        // progress, and it is worth nothing without words. It sits at the bottom, clear of the
        // question, and goes away by itself.
        openCard(
          { text: mascotBreakText(detail.minutes), cta: "", href: "", low: quiet },
          CARD_BREAK_MS
        );
      }
    });
  }, [show, quiet, playPose, openCard]);

  // Alive, not animated: a blink every few seconds, and only when nothing else is happening.
  useEffect(() => {
    if (!show || reduced) return undefined;
    let alive = true;
    let blinkOff;
    let next;
    const schedule = () => {
      const wait = 6000 + Math.random() * 6000;
      next = setTimeout(() => {
        if (!alive) return;
        setBlink(true);
        blinkOff = setTimeout(() => {
          setBlink(false);
          if (alive) schedule();
        }, 150);
      }, wait);
    };
    schedule();
    return () => {
      alive = false;
      clearTimeout(next);
      clearTimeout(blinkOff);
    };
  }, [show, reduced]);

  // Escape closes the line; so does a tap anywhere else on the page.
  useEffect(() => {
    if (!card) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") closeCard();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [card, closeCard]);

  if (!show) return null;

  async function onTap() {
    // A second tap puts the line away rather than opening it again.
    if (card) {
      closeCard();
      return;
    }
    playPose("look");
    // On the question screen she reacts and stops there: nothing she says belongs on top of a
    // question, and a link out of it would throw away what the student has typed.
    if (quiet) return;

    if (!facts.current.loaded) {
      if (facts.current.loading) return;
      facts.current.loading = true;
      const stats = await loadMascotFacts(board, answersVersion);
      facts.current = { loaded: true, loading: false, line: mascotLine(stats) };
    }
    if (facts.current.line) openCard({ ...facts.current.line, low: false });
  }

  return (
    <>
      <button
        type="button"
        className={cx(
          "mascot",
          entry && "mascot--entry",
          entry && !pose && "mascot--entering",
          pose && `mascot--${pose}`,
          blink && !pose && "mascot--blink"
        )}
        // preventDefault keeps the caret in whatever the student was typing in: tapping her is
        // never a reason to lose a half-written answer.
        onPointerDown={(e) => e.preventDefault()}
        onClick={onTap}
        aria-label={MASCOT_NAME}
        aria-expanded={card ? "true" : "false"}
        title={MASCOT_NAME}
      >
        <span className="mascot__clip">
          <span className="mascot__rig">
            <span className="mascot__shadow" />
            <span key={poseSeq} className="mascot__sprite" />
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
      </button>

      {card &&
        createPortal(
          <div
            className={cx("mascot__card", card.low && "mascot__card--low")}
            role="status"
            aria-live="polite"
          >
            <span className="mascot__card-text">{card.text}</span>
            {card.cta && card.href && (
              <Link className="mascot__card-cta" to={card.href} onClick={closeCard}>
                {card.cta}
              </Link>
            )}
            <button
              type="button"
              className="mascot__card-close"
              onClick={closeCard}
              aria-label="Close"
            >
              ×
            </button>
          </div>,
          document.body
        )}
    </>
  );
}
