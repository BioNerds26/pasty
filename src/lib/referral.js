// Invite codes ("referral codes"). A friend's link looks like  https://your-site/?ref=khaled1626
//
// 1. captureRefFromUrl() keeps the code from ANY address in localStorage (key REF_KEY) until the visitor signs up.
// 2. The signup page shows it in an optional field, and the auth provider sends it to the database
//    (set_my_referral) as soon as there is a logged-in session, then clears it.
// An invalid code never blocks anything. Every read and write is wrapped in try/catch because storage can be blocked.

export const REF_KEY = "pasty_ref_v1";

// "  Khaled1626 " -> "khaled1626". Only letters, digits, dot, dash and underscore survive; at most 40 characters.
export const normalizeRef = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 40);

export function readStoredRef() {
  try {
    return normalizeRef(localStorage.getItem(REF_KEY)) || null;
  } catch {
    return null;
  }
}

export function storeRef(value) {
  const code = normalizeRef(value);
  try {
    if (code) localStorage.setItem(REF_KEY, code);
    else localStorage.removeItem(REF_KEY);
  } catch {
    /* nothing to do */
  }
}

export function clearStoredRef() {
  try {
    localStorage.removeItem(REF_KEY);
  } catch {
    /* nothing to do */
  }
}

// Looks for ?ref=... in an address' query string and keeps it. Returns the code that was kept, or null.
export function captureRefFromUrl(search = typeof window === "undefined" ? "" : window.location.search) {
  try {
    const code = normalizeRef(new URLSearchParams(search).get("ref"));
    if (!code) return null;
    storeRef(code);
    return code;
  } catch {
    return null;
  }
}

// The link a student shares with friends
export const referralLink = (code) =>
  `${window.location.origin}/?ref=${encodeURIComponent(code)}`;
