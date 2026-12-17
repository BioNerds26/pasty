// Paper 6 (Alternative to Practical) is the one paper whose questions do not split by chapter: they
// split by the practical skill the question is examining. Every live Paper 6 row carries that skill
// in questions.options->>'question_type' (lowercase snake_case). options->>'question_type_also'
// records the other skills the same row could have matched, which is a note for review: a question
// belongs to one card, its primary type, and is never counted or shown twice.
//
// This file is the one place that knows the twelve skills, the plain-English label a student reads,
// and the order they are drawn in. It is pure - no network, no React - so the setup page, the
// session page and the tests all read the same list, and a label is never typed twice.

export const PAPER_6 = "paper_6";

// The four chunks the twelve skills are drawn in. Twelve cards in one undifferentiated grid is a
// wall on a phone; four short headings with two or three cards under each is not. The families
// follow the order a student works through a practical paper.
export const PAPER_6_FAMILIES = [
  { key: "plan", title: "Planning the experiment" },
  { key: "bench", title: "At the bench" },
  { key: "record", title: "Recording your results" },
  { key: "read", title: "Reading and concluding" },
];

// The twelve skills, in the order they appear inside their family. The key is the value stored in
// the database and must never be invented: a key that is not in this list gets no card.
export const PAPER_6_TYPES = [
  { key: "plan_an_investigation", label: "Planning an investigation", family: "plan" },
  { key: "variables_and_controls", label: "Variables and controls", family: "plan" },
  { key: "measure_and_read_scales", label: "Measuring and reading scales", family: "bench" },
  { key: "food_tests_reagents_and_safety", label: "Food tests and reagents", family: "bench" },
  { key: "draw_a_specimen", label: "Drawing a specimen", family: "bench" },
  { key: "record_results_in_a_table", label: "Recording results in a table", family: "record" },
  { key: "plot_a_graph", label: "Plotting a graph", family: "record" },
  { key: "read_from_a_graph_or_table", label: "Reading graphs and tables", family: "read" },
  { key: "calculate_from_results", label: "Calculating from results", family: "read" },
  { key: "describe_results_and_trends", label: "Describing results and trends", family: "read" },
  { key: "conclusions", label: "Conclusions", family: "read" },
  { key: "errors_and_improvements", label: "Errors and improvements", family: "read" },
];

export const PAPER_6_TYPE_KEYS = PAPER_6_TYPES.map((type) => type.key);

const BY_KEY = new Map(PAPER_6_TYPES.map((type) => [type.key, type]));

// The skill with this key, or null. A row carrying a type nobody defined gets no card.
export function paper6Type(key) {
  return BY_KEY.get(String(key ?? "").trim()) ?? null;
}

// What a student reads on the card and in the session title.
export function paper6TypeLabel(key) {
  return paper6Type(key)?.label ?? "";
}

// Paper 6 only exists on the Cambridge board, and only in Classified practice: a past paper is a
// whole paper, not a set of skills.
export function isPaper6(board, paper) {
  return board === "cambridge_0610" && paper === PAPER_6;
}

// The skill a question row belongs to, however the row was fetched: the whole row, where the type
// sits inside options, or a row selected with `options->>question_type`, where it is already flat.
// Empty when the row has no type, so the caller can decide what to do with it.
export function questionTypeOf(row) {
  if (typeof row?.question_type === "string") return row.question_type.trim();
  let options = row?.options;
  if (typeof options === "string") {
    try {
      options = JSON.parse(options);
    } catch {
      return "";
    }
  }
  if (!options || typeof options !== "object" || Array.isArray(options)) return "";
  const value = options.question_type;
  return typeof value === "string" ? value.trim() : "";
}

// How many questions each skill has. Every one of the twelve is always present, at 0 when nothing
// has landed for it yet, so a card never disappears from the page while the paper is being built.
// A row with no type, or with a type outside the twelve, is counted in `unknown` rather than being
// given a card of its own, so a test can see it instead of it vanishing.
export function countByType(rows = []) {
  const counts = {};
  for (const key of PAPER_6_TYPE_KEYS) counts[key] = 0;
  let unknown = 0;
  for (const row of rows) {
    const key = questionTypeOf(row);
    if (Object.prototype.hasOwnProperty.call(counts, key)) counts[key] += 1;
    else unknown += 1;
  }
  return { counts, unknown };
}

// The page's own shape: families in their fixed order, each holding its skills in their fixed
// order, each with the count to show. Families are never dropped, so all twelve cards are always
// drawn and every skill stays reachable.
export function paper6Families(counts = {}) {
  return PAPER_6_FAMILIES.map((family) => ({
    ...family,
    types: PAPER_6_TYPES.filter((type) => type.family === family.key).map((type) => ({
      ...type,
      count: Number(counts?.[type.key]) || 0,
    })),
  }));
}

// ?types=draw_a_specimen,plot_a_graph -> the keys that are really Paper 6 skills, in the order they
// were asked for, without repeats. Anything else is dropped rather than trusted: a link can be
// edited by hand, and an unknown skill must never reach the query.
export function parseTypeKeys(raw) {
  const seen = new Set();
  const out = [];
  for (const part of String(raw ?? "").split(",")) {
    const key = part.trim();
    if (!BY_KEY.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

// The session's heading: the skill's own label for one, and a plain count for a mix.
export function typesTitle(keys = []) {
  const labels = keys.map(paper6TypeLabel).filter(Boolean);
  if (labels.length === 0) return "";
  if (labels.length === 1) return labels[0];
  return `${labels.length} skills mixed`;
}

// The line under the heading in a session: which skills are in it when there is more than one.
export function typesSubtitle(keys = []) {
  const labels = keys.map(paper6TypeLabel).filter(Boolean);
  if (labels.length <= 1) return "";
  return labels.join(" · ");
}

// The PostgREST filter that keeps only the rows of these skills, for a query on public.questions.
// The json path is read with ->> so the filter is a plain string comparison; `in.(...)` is not
// accepted on a json path, so the skills are ORed together instead.
export function typesFilter(keys = []) {
  return keys.map((key) => `options->>question_type.eq.${key}`).join(",");
}
