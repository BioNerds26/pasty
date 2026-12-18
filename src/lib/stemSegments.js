// src/lib/stemSegments.js
//
// Where a stem's figure and table references become chips, and what belongs to the chip.
// Pure on purpose (no React), so the split can be tested without a browser.
//
// A reference becomes a chip when the question carries the image it names. The punctuation that
// follows a chip is the chip's own: left as loose text it can start a line on its own, and a stem
// that reads "shown in [Fig. 7.2]" followed by a lone full stop looks like a typo to a student.
// The stems are right, so the fix belongs here, at the render.

export const REF_REGEX = /\b((?:Fig(?:ure)?\.?|Table)\s*\d+(?:\.\d+)?)\b/gi;

// Full stops, commas and closing brackets that follow a reference, up to a few characters.
// A space before the punctuation is part of the same defect: "Fig. 4.3 ." is how the stem was
// stored, and leaving that space behind puts a gap between the chip and the full stop.
const TRAILING_PUNCTUATION = /^\s*[.,;:!?)\]}]{1,3}/;

export function cleanStemBreaks(text) {
  return String(text ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function inferMediaLabel(url, index = 0) {
  const str = String(url || "");
  const fig = str.match(/fig(?:ure)?[_-]?(\d+)(?:[_-](\d+))?/i);
  if (fig) return fig[2] ? `Fig. ${fig[1]}.${fig[2]}` : `Fig. ${fig[1]}`;
  const tbl = str.match(/table[_-]?(\d+)(?:[_-](\d+))?/i);
  if (tbl) return tbl[2] ? `Table ${tbl[1]}.${tbl[2]}` : `Table ${tbl[1]}`;
  return index === 0 ? "Diagram" : `Figure ${index + 1}`;
}

export function normalizeMediaList(urls = [], excludeUrl = null) {
  const unique = Array.from(new Set((urls || []).filter(Boolean))).filter(
    (u) => !excludeUrl || u !== excludeUrl
  );
  return unique.map((url, idx) => ({
    url,
    label: inferMediaLabel(url, idx),
    isTable: /table/i.test(url),
  }));
}

function findMatchingMedia(part, media) {
  if (!media?.length) return null;
  const wantsTable = /^table/i.test(part);
  const digits = part.match(/\d+(?:\.\d+)?/)?.[0] || "";
  const major = digits.split(".")[0];

  const pool = media.filter((m) => (wantsTable ? m.isTable : !m.isTable));
  if (!pool.length) return null;

  const exact = pool.find(
    (m) =>
      digits &&
      (m.label.includes(digits) ||
        m.url.includes(digits.replace(".", "_")) ||
        m.url.includes(digits))
  );
  if (exact) return exact;

  const majorMatch = pool.find((m) => major && m.label.includes(major));
  if (majorMatch) return majorMatch;

  if (!wantsTable && pool.length === 1) return pool[0];

  return null;
}

// The stem as an ordered list of pieces:
//   { type: "text", text }                                  plain text, breaks as it always did
//   { type: "ref", text, media, trailing }                  a chip, with the punctuation that follows it
// A reference with no image behind it stays plain text.
export function stemSegments(text, media = []) {
  const cleaned = cleanStemBreaks(text);
  if (!cleaned) return [];
  if (!media.length) return [{ type: "text", text: cleaned }];

  const parts = cleaned.split(REF_REGEX);
  const segments = [];
  for (let idx = 0; idx < parts.length; idx += 1) {
    const part = parts[idx];
    if (idx % 2 === 0) {
      if (part) segments.push({ type: "text", text: part });
      continue;
    }
    const matched = findMatchingMedia(part, media);
    if (!matched) {
      segments.push({ type: "text", text: part });
      continue;
    }
    let trailing = "";
    const next = parts[idx + 1];
    if (next) {
      const found = next.match(TRAILING_PUNCTUATION);
      if (found) {
        trailing = found[0];
        parts[idx + 1] = next.slice(trailing.length);
      }
    }
    segments.push({ type: "ref", text: part, media: matched, trailing });
  }
  return segments;
}

// What a chip opens. The caption must be the words the question uses, not what the file happens to be
// called: a stem that says "shown in Fig. 1.2" was opening an image captioned "Fig. 2" because the
// label was inferred from the file name. The stem is the question; the file name is an accident.
export function chipTarget(segment) {
  if (!segment?.media) return null;
  return { ...segment.media, label: segment.text || segment.media.label };
}
