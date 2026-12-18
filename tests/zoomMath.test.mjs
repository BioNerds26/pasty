// tests/zoomMath.test.mjs
//
// The viewer's arithmetic: never below 1x, never above 6x, and never dragged off the screen.

import test from "node:test";
import assert from "node:assert/strict";

import { MAX_SCALE, clampPan, clampScale, distance, pinchScale } from "../src/lib/zoomMath.js";

test("scale stays between fitting and six times", () => {
  assert.equal(clampScale(0.4), 1);
  assert.equal(clampScale(99), MAX_SCALE);
  assert.equal(clampScale(2.5), 2.5);
  assert.equal(clampScale(NaN), 1);
});

test("a fitted image cannot be panned at all", () => {
  const p = clampPan({ x: 120, y: -80, scale: 1, vw: 392, vh: 800, iw: 392, ih: 500 });
  assert.deepEqual(p, { x: 0, y: 0 });
});

test("a zoomed image can be panned only as far as its edges", () => {
  // 392 wide at 2x is 784, so 196 px of travel each way
  const p = clampPan({ x: 500, y: 500, scale: 2, vw: 392, vh: 800, iw: 392, ih: 500 });
  assert.equal(p.x, 196);
  assert.equal(p.y, 100, "a 500 px tall image at 2x is 1000 px in an 800 px viewport: 100 px of travel");
});

test("pinch scale follows the finger distance", () => {
  assert.equal(pinchScale(1, 100, 200), 2);
  assert.equal(pinchScale(2, 100, 50), 1);
  assert.equal(pinchScale(1, 0, 200), 1, "no starting distance is not a pinch");
  assert.equal(pinchScale(3, 100, 1000), MAX_SCALE);
});

test("distance is plain euclidean, and safe with a missing finger", () => {
  assert.equal(distance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  assert.equal(distance(null, { x: 1, y: 1 }), 0);
});
