// tests/profileState.test.mjs
// node --test tests/profileState.test.mjs
//
// The three answers the app can get when it asks for the signed-in user's profile.
// The case that matters is the middle one: PostgREST returns no row and no exception,
// and the old code treated it as "still loading" forever.

import test from "node:test";
import assert from "node:assert/strict";

import {
  PROFILE_STATE,
  classifyProfileResult,
  isMissingRowError,
} from "../src/lib/profileState.js";

test("a row is ready", () => {
  assert.equal(classifyProfileResult({ data: { id: "u1", full_name: "Nour" }, error: null }), PROFILE_STATE.ready);
});

test("PostgREST PGRST116 is missing, not an error", () => {
  const error = { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", status: 406 };
  assert.equal(isMissingRowError(error), true);
  assert.equal(classifyProfileResult({ data: null, error }), PROFILE_STATE.missing);
});

test("a 406 without the code is still missing", () => {
  assert.equal(classifyProfileResult({ data: null, error: { status: 406, message: "Not Acceptable" } }), PROFILE_STATE.missing);
});

test("no row and no error is missing, not loading", () => {
  assert.equal(classifyProfileResult({ data: null, error: null }), PROFILE_STATE.missing);
});

test("a real failure is an error", () => {
  assert.equal(classifyProfileResult({ data: null, error: { code: "42501", message: "permission denied", status: 403 } }), PROFILE_STATE.error);
});

test("a network failure is an error, never missing", () => {
  const error = { name: "AuthRetryableFetchError", message: "Failed to fetch" };
  assert.equal(isMissingRowError(error), false);
  assert.equal(classifyProfileResult({ data: null, error }), PROFILE_STATE.error);
});

test("the old schema fallback error is not mistaken for a missing row", () => {
  const error = { code: "42703", message: "column profiles.practice_layout does not exist", status: 400 };
  assert.equal(isMissingRowError(error), false);
});
