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

// Questions that share a group_key are parts of one question, e.g. (a), (b)(i), (b)(ii).
// Each group becomes one block: its parts sorted by sub_order (tie-break: source_code).
// Ungrouped rows are blocks of their own. Groups keep the order they first appear in.
export function groupBlocks(rows) {
  const blocks = [];
  const byKey = new Map();
  for (const row of rows) {
    const key = row.group_key;
    if (!key) {
      blocks.push([row]);
      continue;
    }
    let block = byKey.get(key);
    if (!block) {
      block = [];
      byKey.set(key, block);
      blocks.push(block);
    }
    block.push(row);
  }
  for (const block of blocks) {
    if (block.length > 1) block.sort(comparePartOrder);
  }
  return blocks;
}

function comparePartOrder(a, b) {
  const diff = (a.sub_order ?? 999) - (b.sub_order ?? 999);
  if (diff !== 0) return diff;
  return String(a.source_code ?? "").localeCompare(String(b.source_code ?? ""));
}

// Same order as the rows came in, except every group is kept together and sorted inside
export function arrangeGroups(rows) {
  return groupBlocks(rows).flat();
}

// Two rows are the same question when their stems normalise to the same text.
// Used only to stop one practice session showing the same question twice.
// The rows themselves are never removed: a past paper still has every question it should.
function normalizeForDedupe(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .slice(0, 180);
}

// A block's identity is the stem of its first part. Very short stems are left alone,
// because two unrelated one-word questions can normalise to the same text.
function blockIdentity(block) {
  const stem = normalizeForDedupe(block[0]?.stem);
  return stem.length >= 25 ? stem : null;
}

// When the same question exists more than once, keep the most complete copy: all of
// its parts first, then whichever carries a video or a figure, because that is the
// better question to meet.
function blockWeight(block) {
  const media = block.reduce((total, row) => {
    let weight = 0;
    if (row.video_url) weight += 2;
    if (Array.isArray(row.stem_image_urls) && row.stem_image_urls.length) weight += 2;
    if (Array.isArray(row.mark_scheme_image_urls) && row.mark_scheme_image_urls.length) weight += 1;
    return total + weight;
  }, 0);
  return block.length * 10 + media;
}

// Collapse blocks that are the same question, keeping one. Order is preserved and the
// surviving block sits where the first copy was. Blocks with no identity pass through.
export function dedupeBlocks(blocks) {
  const kept = new Map();
  const out = [];
  for (const block of blocks) {
    const id = blockIdentity(block);
    if (!id) {
      out.push(block);
      continue;
    }
    const existing = kept.get(id);
    if (!existing) {
      kept.set(id, block);
      out.push(block);
      continue;
    }
    if (blockWeight(block) > blockWeight(existing)) {
      const at = out.indexOf(existing);
      if (at !== -1) out[at] = block;
      kept.set(id, block);
    }
  }
  return out;
}

// Mix (optional) and cut to the chosen size.
// Shuffling moves whole groups as one unit, so parts never get separated or reordered.
// The cut never splits a group: a group that does not fit is skipped for a smaller one.
export function buildSet(rows, { shuffle = false, limit = null, random = Math.random } = {}) {
  // Dedupe before shuffling so the mix stays fair, and after grouping so a question
  // is never split. A question that appears in two papers is asked once per session.
  const grouped = dedupeBlocks(groupBlocks(rows));
  const blocks = shuffle ? shuffled(grouped, random) : grouped;
  if (!limit) return blocks.flat();
  const out = [];
  for (const block of blocks) {
    if (out.length >= limit) break;
    if (out.length + block.length > limit) continue;
    out.push(...block);
  }
  return out;
}
