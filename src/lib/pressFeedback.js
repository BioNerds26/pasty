// src/lib/pressFeedback.js
//
// Press feedback: the tap a student feels, not a redesign.
//
// Three parts, and the owner set all three:
//   - a 3.5 per cent depress on the surfaces a student taps. It is a transform, so it cannot move
//     the layout: the element's box is the same size and nothing beside it shifts by a pixel.
//   - a short pop on anything that appears from the tap (a panel, a mark scheme, a hint).
//   - an 8 ms vibrate on Android, behind a feature check, so a browser without the API is untouched.
// All of it sits inside a prefers-reduced-motion guard: with reduced motion on, nothing moves and
// nothing buzzes, and the press still registers because the tap itself is unchanged.
//
// The depress and the pop are CSS (.tap and .pop-in in src/index.css). This file owns the haptic and
// the one listener that fires it, so a new tap surface is a class rather than a handler.

export function prefersReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// 8 ms on Android, and only when the browser actually has the API.
export function tapFeedback({ navigatorRef = typeof navigator === "undefined" ? null : navigator } = {}) {
  if (!navigatorRef) return false;
  if (typeof navigatorRef.vibrate !== "function") return false;
  if (!/android/i.test(navigatorRef.userAgent || "")) return false;
  if (prefersReducedMotion()) return false;
  try {
    return navigatorRef.vibrate(8) === true;
  } catch {
    return false;
  }
}

// One listener for every surface marked .tap. Passive and capture-free: it never interferes with the
// tap itself, and it never fires for a press the student did not make on a marked surface.
export function installTapFeedback(doc = typeof document === "undefined" ? null : document) {
  if (!doc || typeof doc.addEventListener !== "function") return () => {};
  const onPointerDown = (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== "function") return;
    if (!target.closest(".tap")) return;
    tapFeedback();
  };
  doc.addEventListener("pointerdown", onPointerDown, { passive: true });
  return () => doc.removeEventListener("pointerdown", onPointerDown);
}
