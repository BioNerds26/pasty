// The mark scheme points of a question, as a list of strings.
// Older questions only have plain text in mark_scheme, so they return [] and keep working
// with the old "give yourself a number" buttons.
export function pointsOf(question) {
  const raw = question?.mark_scheme_points;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((p) => (typeof p === "string" ? p : p?.text ?? ""))
    .map((p) => String(p).trim())
    .filter(Boolean);
}

// What the admin types, one point per line, becomes the list. A leading bullet or number is dropped.
export function parsePoints(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[•·*-]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
}
