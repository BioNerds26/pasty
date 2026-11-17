// Helpers for building a practice set from one or more chapters.

export const SET_SIZES = [10, 20, 40, "all"];
export const MAX_FETCH = 1000; // the most rows Supabase returns in one request

// Fisher-Yates shuffle: a fair random order. Returns a new list, the original is untouched.
export function shuffled(list, random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// "10" / "20" / "40" -> number, anything else ("all", missing) -> null = no limit
export function limitFromParam(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// ?topics=1,5,7 (new) or ?topic=5 (older links) -> [1, 5, 7]
export function parseTopicIds(params) {
  const raw = params.get("topics") ?? params.get("topic") ?? "";
  return [...new Set(raw.split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0))];
}

// Mix (optional) and cut to the chosen size
export function buildSet(rows, { shuffle = false, limit = null, random = Math.random } = {}) {
  const list = shuffle ? shuffled(rows, random) : rows;
  return limit ? list.slice(0, limit) : list;
}
