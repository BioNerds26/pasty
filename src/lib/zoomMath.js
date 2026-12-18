// src/lib/zoomMath.js
//
// The arithmetic behind the figure viewer, kept pure so it can be tested without a browser.
//
// The rule that matters: a zoomed figure may not be dragged off the screen. Every diagram in the bank
// has its answer in the middle of the picture, so losing the middle is the same as losing the figure.
export const MIN_SCALE = 1;
export const MAX_SCALE = 6;

export function clampScale(scale) {
  if (!Number.isFinite(scale)) return MIN_SCALE;
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

// How far the image may be moved on each axis at a given scale, for a fitted image of size iw x ih in
// a viewport of vw x vh. At scale 1 there is nowhere to go, which is what keeps a tap from shifting it.
export function panBounds({ scale, vw, vh, iw, ih }) {
  const s = clampScale(scale);
  const maxX = Math.max(0, (iw * s - vw) / 2);
  const maxY = Math.max(0, (ih * s - vh) / 2);
  return { maxX, maxY };
}

export function clampPan({ x = 0, y = 0, scale = 1, vw = 0, vh = 0, iw = 0, ih = 0 }) {
  const { maxX, maxY } = panBounds({ scale, vw, vh, iw, ih });
  return {
    // The `|| 0` turns a negative zero into a plain zero: the same number to a browser, a different
    // one to a test.
    x: Math.min(maxX, Math.max(-maxX, x)) || 0,
    y: Math.min(maxY, Math.max(-maxY, y)) || 0,
  };
}

// Two-finger distance, used for the pinch ratio.
export function distance(a, b) {
  if (!a || !b) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// The scale a pinch should land on, given the scale it started at and the two finger distances.
export function pinchScale(startScale, startDistance, currentDistance) {
  if (!startDistance) return clampScale(startScale);
  return clampScale(startScale * (currentDistance / startDistance));
}
