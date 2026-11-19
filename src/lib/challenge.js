// The 5-minute welcome challenge (/welcome-challenge): where a student lands after signing up or logging in.
//
// The database remembers "challenge finished" in profiles.has_completed_challenge (set by the complete_challenge() function).
// "Skip to dashboard" is remembered on this device only, in localStorage under SKIP_KEY.

export const SKIP_KEY = "pasty_challenge_skipped";
export const CHALLENGE_SIZE = 5; // questions in the challenge
export const CHALLENGE_MINUTES = 5; // soft timer (display only, never enforced)

export function challengeSkipped() {
  try {
    return localStorage.getItem(SKIP_KEY) === "1";
  } catch {
    return false;
  }
}

export function markChallengeSkipped() {
  try {
    localStorage.setItem(SKIP_KEY, "1");
  } catch {
    /* private mode: the challenge may be offered again next login, which is harmless */
  }
}

// Where to send a student right after they sign up or log in.
// The challenge only when it is not finished and was not skipped; otherwise the dashboard.
// (Never straight into a practice session.)
export function postLoginPath(profile) {
  if (profile && profile.has_completed_challenge === false && !challengeSkipped()) return "/welcome-challenge";
  return "/dashboard";
}
