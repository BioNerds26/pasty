// What happened when we asked for the signed-in user's profile row.
//
// There are three answers, not two. "Ready" and "error" were the only ones the app knew about, and
// the third, "missing", is the one that used to leave a student on a loading skeleton forever:
// the request succeeds with no row, so nothing throws and nothing is ever set.
//
// A row can be missing because the account was deleted while its token was still valid (a JWT keeps
// working until it expires, even after the user is gone), or because the profile write behind a
// signup never landed. Both are states the page has to show, not errors to swallow.

export const PROFILE_STATE = Object.freeze({
  loading: "loading",
  ready: "ready",
  missing: "missing",
  error: "error",
});

// PostgREST answers a `.single()` that matched no row with PGRST116 and HTTP 406.
// The message is checked too, because the code has not been stable across supabase-js versions.
export function isMissingRowError(error) {
  if (!error) return false;
  const code = String(error.code || "");
  const status = Number(error.status || 0);
  const message = String(error.message || error.details || "");
  if (code === "PGRST116") return true;
  if (status === 406) return true;
  return /json object requested|multiple \(or no\) rows|0 rows|no rows returned/i.test(message);
}

// data present -> ready. No row -> missing. Anything else -> error.
export function classifyProfileResult(result) {
  const { data, error } = result || {};
  if (data && typeof data === "object" && data.id) return PROFILE_STATE.ready;
  if (isMissingRowError(error)) return PROFILE_STATE.missing;
  if (error) return PROFILE_STATE.error;
  // No error and no row: treat it as missing, which is what it is.
  return PROFILE_STATE.missing;
}
