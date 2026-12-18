// tests/pressFeedback.test.mjs
// node --test tests/pressFeedback.test.mjs
//
// The haptic half of the press feedback. The depress and the pop are CSS (src/index.css); what can
// be checked here is that the buzz is 8 ms, Android only, behind a feature check, and silent under
// reduced motion. The listener that calls it is covered by the last test.

import test from "node:test";
import assert from "node:assert/strict";

import { installTapFeedback, tapFeedback } from "../src/lib/pressFeedback.js";

const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 7) Chrome/120 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/120 Safari/537.36";

function fakeNavigator({ ua, withApi = true } = {}) {
  const calls = [];
  const nav = { userAgent: ua };
  if (withApi) nav.vibrate = (ms) => { calls.push(ms); return true; };
  return { nav, calls };
}

test("an Android browser with the API gets exactly 8 ms", () => {
  const { nav, calls } = fakeNavigator({ ua: ANDROID });
  assert.equal(tapFeedback({ navigatorRef: nav }), true);
  assert.deepEqual(calls, [8]);
});

test("a desktop browser is not buzzed", () => {
  const { nav, calls } = fakeNavigator({ ua: DESKTOP });
  assert.equal(tapFeedback({ navigatorRef: nav }), false);
  assert.deepEqual(calls, []);
});

test("a browser without the API is untouched", () => {
  const { nav, calls } = fakeNavigator({ ua: ANDROID, withApi: false });
  assert.equal(tapFeedback({ navigatorRef: nav }), false);
  assert.deepEqual(calls, []);
});

test("reduced motion silences the buzz as well as the movement", () => {
  const { nav, calls } = fakeNavigator({ ua: ANDROID });
  globalThis.window = { matchMedia: () => ({ matches: true }) };
  try {
    assert.equal(tapFeedback({ navigatorRef: nav }), false);
    assert.deepEqual(calls, []);
  } finally {
    delete globalThis.window;
  }
});

test("a browser that throws on vibrate does not break the tap", () => {
  const nav = { userAgent: ANDROID, vibrate: () => { throw new Error("nope"); } };
  assert.equal(tapFeedback({ navigatorRef: nav }), false);
});

test("the listener only fires for a surface marked .tap", () => {
  const { nav, calls } = fakeNavigator({ ua: ANDROID });
  const listeners = {};
  const doc = {
    addEventListener: (name, fn) => { listeners[name] = fn; },
    removeEventListener: () => {},
  };
  const hadNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: nav, configurable: true, writable: true });
  const uninstall = installTapFeedback(doc);
  const onTap = { closest: (sel) => (sel === ".tap" ? {} : null) };
  const offTap = { closest: () => null };
  listeners.pointerdown({ target: offTap });
  assert.deepEqual(calls, []);
  listeners.pointerdown({ target: onTap });
  assert.deepEqual([...calls], [8]);
  uninstall();
  if (hadNavigator) Object.defineProperty(globalThis, "navigator", hadNavigator);
  else delete globalThis.navigator;
});
