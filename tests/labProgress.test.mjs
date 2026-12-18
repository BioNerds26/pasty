// tests/labProgress.test.mjs
//
// "After the first run" has to survive a reload, and it must fail closed: if storage is unavailable,
// the student sees the hook, not the whole explanation.

import test from "node:test";
import assert from "node:assert/strict";

import { hasRunLab, markLabRun } from "../src/lib/labProgress.js";

function withStorage(store) {
  globalThis.localStorage = store;
}

test("a lab that has not been run is not unlocked", () => {
  const store = new Map();
  withStorage({ getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) });
  assert.equal(hasRunLab("enzyme_lab"), false);
});

test("marking a run survives, and is per lab", () => {
  const store = new Map();
  withStorage({ getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) });
  markLabRun("enzyme_lab");
  assert.equal(hasRunLab("enzyme_lab"), true);
  assert.equal(hasRunLab("photosynthesis_lab"), false);
});

test("storage that throws leaves the student on the hook rather than the whole script", () => {
  withStorage({
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
  });
  assert.equal(hasRunLab("enzyme_lab"), false);
  assert.doesNotThrow(() => markLabRun("enzyme_lab"));
});
