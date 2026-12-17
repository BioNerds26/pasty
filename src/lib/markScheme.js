// The mark scheme points of a question.
//
// Older questions only have plain text in mark_scheme, so they return [] and keep working
// with the old "give yourself a number" buttons.
//
// A point is normally just its text. Two extra shapes let a scheme say what the paper actually
// awards, without changing what a plain list means:
//
//   "birds"                                     plain point: one mark when ticked
//   { text: "birds", group: "similarities" }    a point inside a group
//   { text: "any other valid point", avp: true } any valid point: shown, never auto-credited
//   { group: "similarities", cap: 3 }           a group header: at most 3 of its points count
//   { group: null }                             closes the current group, so what follows is plain
//
// A scheme with no group headers behaves exactly as it always has: every ticked point is a
// mark, capped at the question's marks.
//
// A header takes the points under it until the next header, so a group can be written as one
// block. In the admin box the same things are typed as [[group similarities cap 3]], [[avp]] text
// and [[end]] to close the group.

const GROUP_HEADER = /^\[\[group\s+(.+?)\]\]$/i;
// A ladder marker typed on its own line, for a scheme that marks a whole key rather than a list:
// [[ladder 7=4 5=3 3=2 1=1]] means 7 or more correct is 4 marks, 5 or 6 is 3, and so on. There is
// no field for it: the marker is the only place a ladder is declared, and the row's type is read
// from the markers it carries.
const LADDER_HEADER = /^\[\[ladder\s+(.+?)\]\]$/i;
const GROUP_END = /^\[\[end\]\]$/i;
const AVP_PREFIX = /^\[\[avp\]\]\s*/i;

// A scheme prints a placeholder where any acceptable point earns the mark: a bare "AVP", "AVP e.g.
// obesity", "any one of: A / B / C", "any other valid point". A student never writes that line, so
// it must never become a tick box worth a mark. It lands as an open-set point instead: shown,
// never auto-credited. formatSuggester's OPEN_SET is the same vocabulary; the list lives here so
// the bulk import and the admin form cannot drift apart.
const OPEN_SET_POINT =
  /^(?:avp\b|any (?:one|two|three|four|five|\d+) of\b|any other (?:valid|suitable|reasonable|appropriate)\b|any (?:other )?appropriate\b)/i;

export function isOpenSetPoint(text) {
  return OPEN_SET_POINT.test(String(text ?? "").replace(/\s+/g, " ").trim());
}

// The import writes its points back as one text block, so a placeholder has to carry the marker
// with it: this is the one place a bulk row and a typed row are made to say the same thing.
export function markOpenSetLines(lines) {
  return (Array.isArray(lines) ? lines : [])
    .map((line) => String(line ?? "").trim())
    .filter(Boolean)
    .map((line) => (isOpenSetPoint(line) && !AVP_PREFIX.test(line) ? `[[avp]] ${line}` : line));
}
// A line that is printed in the scheme but is not something a student writes: a routing step in a
// key ("Go to 5"), a heading, a worked line. It is kept for reference and is never a point, so it
// can never be ticked and never counts towards a ladder.
const NOTE_PREFIX = /^\[\[note\]\]\s*/i;

// Every line of a scheme is one of these. A line that is not something a student writes is
// structure, and structure is consumed before it can become a score: a group heading, a ladder, a
// note, an AVP marker, an end marker. A line that starts with a marker this list does not know is
// reported and not scored, so the next paper that prints something new fails loudly instead of
// quietly paying for it. Only a plain line becomes a point.
const SCHEME_MARKERS = [
  { kind: "end", re: GROUP_END },
  { kind: "group", re: GROUP_HEADER },
  { kind: "ladder", re: LADDER_HEADER },
  { kind: "note", re: NOTE_PREFIX },
  { kind: "avp", re: AVP_PREFIX },
];

function classifyLine(text) {
  const line = String(text ?? "").trim();
  for (const marker of SCHEME_MARKERS) {
    const match = marker.re.exec(line);
    if (match) return { kind: marker.kind, match };
  }
  return { kind: line.startsWith("[[") ? "unknown" : "point" };
}
const BULLET = /^\s*(?:[•·*-]|\d+[.)])\s+/;

const textOf = (entry) => (typeof entry === "string" ? entry : entry?.text ?? "");
const groupIdOf = (name) => String(name ?? "").trim().toLowerCase();

// A header typed as [[group similarities cap 3]]. A "cap" that is not a whole number is kept
// as an unusable value so the row is reported instead of quietly scored without a cap.
function headerFromText(text) {
  const match = GROUP_HEADER.exec(String(text).trim());
  if (!match) return null;
  let body = match[1].trim();
  let cap = null;
  const withCap = /\s+cap\s+(\S+)\s*$/i.exec(body);
  if (withCap) {
    const value = Number(withCap[1]);
    cap = Number.isInteger(value) && value > 0 ? value : Number.NaN;
    body = body.slice(0, withCap.index).trim();
  }
  return { group: body, cap };
}

// "7=4 5=3 3=2 1=1" as rungs, highest first. Anything that is not a pair is reported, not dropped.
function ladderFromText(text) {
  const rungs = [];
  let bad = null;
  String(text)
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean)
    .forEach((token) => {
      const m = /^(\d+)=(\d+)$/.exec(token);
      if (!m) {
        bad = token;
        return;
      }
      rungs.push({ min: Number(m[1]), marks: Number(m[2]) });
    });
  if (bad !== null) return { rungs: null, problem: `Ladder step "${bad}" is not written as correct=marks.` };
  if (!rungs.length) return { rungs: null, problem: "The ladder has no steps." };
  rungs.sort((a, b) => b.min - a.min);
  return { rungs, problem: null };
}

// A mark ladder: the highest rung whose min the student reached, never above the question's marks.
function ladderScore(count, rungs, maxMarks) {
  for (const rung of rungs) if (count >= rung.min) return Math.min(maxMarks, rung.marks);
  return 0;
}

// What the admin types, one point per line, becomes the list. A leading bullet or number is
// dropped. Group headers and AVP markers become the objects described above.
export function parsePoints(text) {
  const out = [];
  String(text || "")
    .split(/\r?\n/)
    .forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      if (GROUP_END.test(trimmed)) {
        out.push({ group: null });
        return;
      }
      const header = headerFromText(trimmed);
      if (header) {
        out.push(header);
        return;
      }
      const avp = AVP_PREFIX.test(trimmed);
      const body = (avp ? trimmed.replace(AVP_PREFIX, "") : trimmed.replace(BULLET, "")).trim();
      if (!body) return;
      out.push(avp || isOpenSetPoint(body) ? { text: body, avp: true } : body);
    });
  return out;
}

// The same list back as text for the admin box, so opening a capped row and saving it keeps
// the caps and the AVP points instead of flattening them.
export function pointsToText(questionOrPoints) {
  const raw = Array.isArray(questionOrPoints)
    ? questionOrPoints
    : Array.isArray(questionOrPoints?.mark_scheme_points)
      ? questionOrPoints.mark_scheme_points
      : [];
  return raw
    .map((entry) => {
      if (entry && typeof entry === "object" && !("text" in entry) && "group" in entry) {
        const name = String(entry.group ?? "").trim();
        if (!name) return "[[end]]";
        const cap = entry.cap;
        return cap === null || cap === undefined
          ? `[[group ${name}]]`
          : `[[group ${name} cap ${Number.isInteger(cap) ? cap : String(cap)}]]`;
      }
      const text = String(textOf(entry) ?? "").trim();
      if (!text) return "";
      return entry && typeof entry === "object" && entry.avp ? `[[avp]] ${text}` : text;
    })
    .filter(Boolean)
    .join("\n");
}

// The structure the grader and the checklist use: the points in the order they are shown,
// the groups they belong to, and anything in the row that cannot be scored as written.
export function markSchemePlan(question) {
  const raw = Array.isArray(question?.mark_scheme_points) ? question.mark_scheme_points : [];
  const points = [];
  const groups = [];
  const problems = [];
  let ladder = null;
  const notes = [];
  let current = null;

  const openGroup = (name, cap, rawIndex) => {
    const id = groupIdOf(name);
    if (!id) {
      problems.push(`A group header at point ${rawIndex + 1} has no name.`);
      current = null;
      return;
    }
    if (groups.some((g) => g.id === id)) {
      problems.push(`Group "${id}" is declared more than once.`);
    }
    const usable = Number.isInteger(cap) && cap > 0;
    if (cap !== null && !usable) {
      problems.push(`Group "${id}" has a cap that is not a positive whole number.`);
    }
    current = { id, cap: usable ? cap : null, rawIndex, points: 0 };
    groups.push(current);
  };

  raw.forEach((entry, rawIndex) => {
    const line = typeof entry === "string" ? entry.trim() : "";
    if (line) {
      const kind = classifyLine(line);
      if (kind.kind === "end") {
        current = null;
        return;
      }
      if (kind.kind === "group") {
        const header = headerFromText(line);
        if (header) openGroup(header.group, header.cap, rawIndex);
        return;
      }
      if (kind.kind === "ladder") {
        const parsed = ladderFromText(kind.match[1]);
        if (parsed.problem) problems.push(parsed.problem);
        else ladder = parsed.rungs;
        return;
      }
      if (kind.kind === "note") {
        const text = line.slice(kind.match[0].length).trim();
        if (text) notes.push(text);
        return;
      }
      if (kind.kind === "unknown") {
        problems.push(`The line "${line}" starts with a marker this grader does not recognise, so it is not scored.`);
        return;
      }
    }
    if (entry && typeof entry === "object" && !("text" in entry) && "group" in entry) {
      if (!String(entry.group ?? "").trim()) {
        current = null;
        return;
      }
      openGroup(entry.group, entry.cap === undefined ? null : Number(entry.cap), rawIndex);
      return;
    }
    const rawText = textOf(entry);
    if (typeof rawText !== "string" || !rawText.trim()) return;
    const trimmed = rawText.trim();
    const avp =
      (entry && typeof entry === "object" && Boolean(entry.avp)) ||
      classifyLine(trimmed).kind === "avp" ||
      isOpenSetPoint(trimmed.replace(AVP_PREFIX, ""));
    const text = trimmed.replace(AVP_PREFIX, "").trim();
    if (!text) return;
    const explicit = entry && typeof entry === "object" && "group" in entry;
    const group = explicit ? (entry.group ? groupIdOf(entry.group) : null) : current?.id ?? null;
    if (group && !groups.some((g) => g.id === group)) {
      problems.push(`Point "${text}" names group "${group}", which the scheme never declares.`);
    }
    if (group && current?.id === group) current.points += 1;
    points.push({ index: points.length, rawIndex, text, group, avp });
  });

  groups.forEach((g) => {
    const count = points.filter((p) => p.group === g.id).length;
    if (count === 0) problems.push(`Group "${g.id}" has no points under it.`);
    if (g.cap !== null && count < g.cap) {
      problems.push(`Group "${g.id}" caps at ${g.cap} but lists only ${count} point${count === 1 ? "" : "s"}.`);
    }
  });

  // Which shape the scheme is. There is no column for this and there is not going to be one: the
  // shape is read from the markers in the scheme itself, so the points are the only place a row
  // says what it is.
  //   points    no markers: one mark per ticked point, capped at the question's marks
  //   sections  [[group ...]] headers: headed lists whose caps add up, then capped
  //   ladder    [[ladder 7=4 ...]]: a rung per number of correct points
  const maxMarks = Number(question?.max_marks) || 0;
  if (groups.length && maxMarks) {
    const awardable =
      points.filter((p) => !p.group && !p.avp).length +
      groups.reduce((sum, g) => sum + (g.cap === null ? points.filter((p) => p.group === g.id && !p.avp).length : g.cap), 0);
    if (awardable < maxMarks) {
      problems.push(`The scheme can award ${awardable} mark${awardable === 1 ? "" : "s"} but the question is worth ${maxMarks}.`);
    }
    groups.forEach((g) => {
      if (g.cap !== null && g.cap > maxMarks) {
        problems.push(`Group "${g.id}" caps at ${g.cap}, more than the question's ${maxMarks} mark${maxMarks === 1 ? "" : "s"}.`);
      }
    });
  }

  const type = ladder ? "ladder" : groups.length ? "sections" : "points";
  if (type === "ladder" && !ladder) {
    problems.push("The row says its scheme is a ladder but no rungs are set.");
  }
  if ((type === "sections" || type === "lists") && !groups.length) {
    problems.push(`The row says its scheme is "${type}" but declares no headed sections.`);
  }

  return { points, groups, problems, cap: maxMarks || points.length || 1, ladder, type, notes };
}

// The point texts, in the order they are shown. Group headers are not points; AVP points are,
// so the student still reads them.
export function pointsOf(question) {
  const raw = question?.mark_scheme_points;
  if (!Array.isArray(raw)) return [];
  return markSchemePlan(question).points.map((p) => p.text);
}

// How many marks the scheme can actually award: every plain point, plus each group's cap or,
// for a group with no cap, its number of points. AVP points award nothing.
export function awardableMarks(question) {
  const plan = markSchemePlan(question);
  const plain = plan.points.filter((p) => !p.group && !p.avp).length;
  return (
    plain +
    plan.groups.reduce(
      (sum, g) =>
        sum +
        (g.cap === null ? plan.points.filter((p) => p.group === g.id && !p.avp).length : g.cap),
      0
    )
  );
}

// How many points a typed scheme really has, ignoring group headers.
export function countPoints(text) {
  return pointsOf({ mark_scheme_points: parsePoints(text) }).length;
}

// How many marks the ticked points are worth. A capped group never gives more than its cap, an
// AVP point never gives anything, and the total never exceeds the question's marks.
export function scoreTickedPoints(question, ticked = []) {
  const plan = markSchemePlan(question);
  const picked = new Set(
    (Array.isArray(ticked) ? ticked : []).filter((i) => Number.isInteger(i) && i >= 0 && i < plan.points.length)
  );
  const perGroup = {};
  plan.groups.forEach((g) => {
    perGroup[g.id] = { count: 0, cap: g.cap, earned: 0 };
  });
  let ungrouped = 0;
  const avpTicked = [];

  plan.points.forEach((point, i) => {
    if (!picked.has(i)) return;
    if (point.avp) {
      avpTicked.push(i);
      return;
    }
    if (!point.group) {
      ungrouped += 1;
      return;
    }
    if (!perGroup[point.group]) perGroup[point.group] = { count: 0, cap: null, earned: 0 };
    perGroup[point.group].count += 1;
  });

  let raw = ungrouped;
  Object.values(perGroup).forEach((g) => {
    g.earned = g.cap === null ? g.count : Math.min(g.count, g.cap);
    raw += g.earned;
  });

  // A ladder scheme marks the whole key, not each point: two correct out of seven is one mark, not
  // two. Without a ladder the score stays one mark per ticked point, capped at the question's marks.
  // A ladder marks the key, not each point: two correct out of seven is one mark, not two. Without
  // a ladder the score stays one mark per ticked point, capped at the question's marks.
  const score = plan.ladder ? ladderScore(raw, plan.ladder, plan.cap) : Math.min(raw, plan.cap);

  return {
    score,
    cap: plan.cap,
    raw,
    perGroup,
    avpTicked,
    problems: plan.problems,
    ladder: plan.ladder,
    type: plan.type,
  };
}

// Whether the student may tick this point at all: an AVP point is never ticked, and a capped
// group stops taking ticks once its cap is reached.
export function canTickPoint(plan, ticked, index) {
  const point = plan?.points?.[index];
  if (!point || point.avp) return false;
  if ((Array.isArray(ticked) ? ticked : []).includes(index)) return true;
  if (!point.group) return true;
  const group = plan.groups.find((g) => g.id === point.group);
  if (!group || group.cap === null) return true;
  const already = (Array.isArray(ticked) ? ticked : []).filter(
    (i) => plan.points[i]?.group === point.group && !plan.points[i]?.avp
  ).length;
  return already < group.cap;
}
