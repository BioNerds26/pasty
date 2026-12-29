// Cambridge 0610 Core papers. They sit in the Cambridge list so admins can upload them, but
// student pickers only show them to Year 9 Core students (see studentPapersFor and useYear9Scope).
// The values are the questions.paper values: Paper 1 = Core multiple choice, Paper 3 = Core theory.
export const CORE_PAPER_OPTIONS = [
  {
    value: "paper_1",
    short: "Paper 1",
    name: "Core MCQ",
    blurb: "Core multiple choice. Pick A, B, C or D and get instant feedback.",
    core: true,
  },
  {
    value: "paper_3",
    short: "Paper 3",
    name: "Core Theory",
    blurb: "Core theory. Write your answer, then check the mark scheme.",
    core: true,
  },
];

// Year 9 Cambridge students practise the Core papers only. profiles.school_year holds the
// text "Year 9" (set on Signup and on the Profile page).
export const CORE_PAPERS = CORE_PAPER_OPTIONS.map((p) => p.value);
export const YEAR9_CORE_NOTE =
  "منهج Year 9: متاح أسئلة الكور فقط (Paper 1 و Paper 3) · Year 9 Core Mode (Paper 1 & Paper 3 only)";

export const YEAR_RANGE_OPTIONS = [
  { value: "recent", label: "أحدث 4 سنين (2023–2026)" },
  { value: "all", label: "كل السنين (2015–2026)" },
];

// One entry per exam board. Everything board-specific lives here, so the rest of the
// app just asks "what does this student's board look like?".
export const BOARD_CONFIG = {
  cambridge_0610: {
    value: "cambridge_0610",
    label: "Cambridge IGCSE 0610",
    short: "Cambridge 0610",
    blurb: "Paper 2, Paper 4 and Paper 6",
    hasVariants: true,
    sessions: [
      { value: "feb_mar", label: "Feb/March" },
      { value: "may_jun", label: "May/June" },
      { value: "oct_nov", label: "Oct/Nov" },
    ],
    papers: [
      {
        value: "paper_2",
        short: "Paper 2",
        name: "Multiple Choice",
        blurb: "Pick A, B, C or D and get instant feedback.",
      },
      {
        value: "paper_4",
        short: "Paper 4",
        name: "Theory",
        blurb: "Write your answer, then check the mark scheme.",
      },
      {
        value: "paper_6",
        short: "Paper 6",
        name: "Alternative to Practical",
        blurb: "Practical skills questions, marked by you.",
      },
      ...CORE_PAPER_OPTIONS,
    ],
  },
  edexcel_4bi1: {
    value: "edexcel_4bi1",
    label: "Edexcel IGCSE 4BI1",
    short: "Edexcel 4BI1",
    blurb: "Paper 1B and Paper 2B",
    hasVariants: false,
    sessions: [
      // January is a retired series for Edexcel: the last sitting was January 2023, and Pearson
      // replaced it with November. The questions are still good practice and still on the current
      // specification, so they stay in the picker, labelled for what they are rather than hidden.
      { value: "jan", label: "January", retired: true, retiredNote: "Retired series: Edexcel's last January sitting was 2023. Good practice, but not the exam you will sit." },
      { value: "may_jun", label: "May/June" },
      { value: "oct_nov", label: "Oct/Nov" },
    ],
    papers: [
      {
        value: "paper_1b",
        short: "Paper 1B",
        name: "Biology Paper 1B",
        blurb: "Questions from Edexcel Biology Paper 1B.",
      },
      {
        value: "paper_2b",
        short: "Paper 2B",
        name: "Biology Paper 2B",
        blurb: "Questions from Edexcel Biology Paper 2B.",
      },
    ],
  },
  cambridge_0625: {
    value: "cambridge_0625",
    label: "Cambridge IGCSE 0625",
    short: "Cambridge 0625",
    // Not offered at signup until the 0625 questions are published. Pages and the admin still see it.
    hidden: true,
    blurb: "Paper 2 (Extended multiple choice)",
    hasVariants: true,
    sessions: [
      { value: "feb_mar", label: "Feb/March" },
      { value: "may_jun", label: "May/June" },
      { value: "oct_nov", label: "Oct/Nov" },
    ],
    papers: [
      {
        value: "paper_2",
        short: "Paper 2",
        name: "Multiple Choice (Extended)",
        blurb: "Pick A, B, C or D and get instant feedback.",
      },
    ],
  },
  cambridge_0620: {
    value: "cambridge_0620",
    label: "Cambridge IGCSE 0620",
    short: "Cambridge 0620",
    // Not offered at signup until the 0620 chapters and questions exist. Pages and the admin still see it.
    hidden: true,
    blurb: "Paper 2 (Extended multiple choice)",
    hasVariants: true,
    sessions: [
      { value: "feb_mar", label: "Feb/March" },
      { value: "may_jun", label: "May/June" },
      { value: "oct_nov", label: "Oct/Nov" },
    ],
    papers: [
      {
        value: "paper_2",
        short: "Paper 2",
        name: "Multiple Choice (Extended)",
        blurb: "Pick A, B, C or D and get instant feedback.",
      },
    ],
  },
};

// For the signup picker
export const BOARDS = Object.values(BOARD_CONFIG);
// The boards a student or a guest may pick anywhere on the site. A board marked hidden: true keeps its
// pages and its admin screens but is not offered to students, so nobody can choose a board that has no
// questions yet. Publishing a board is one line: delete its hidden: true.
export const VISIBLE_BOARDS = BOARDS.filter((b) => !b.hidden);

// Falls back to Cambridge only to avoid a crash; the signed-in student's board is always set.
export const configFor = (board) => BOARD_CONFIG[board] ?? BOARD_CONFIG.cambridge_0610;
export const boardLabel = (board) => BOARD_CONFIG[board]?.label ?? "";
export const papersFor = (board) => configFor(board).papers;
// The papers a student may pick outside Year 9 Core mode: everything except the Core papers.
export const studentPapersFor = (board) => configFor(board).papers.filter((p) => !p.core);
export const sessionsFor = (board) => configFor(board).sessions;

// Is this student on the Year 9 Cambridge Core track? Admins are never restricted.
export function isYear9CoreStudent(profile) {
  if (!profile) return false;
  if (profile.is_admin === true || profile.role === "admin") return false;
  const yr = String(profile.school_year ?? "").trim().toLowerCase();
  return (yr === "year 9" || yr === "grade 9") && profile.board === "cambridge_0610";
}

// The paper values a student may practise, or null when nothing is restricted.
// Edexcel has no Core/Extended tiers, so Edexcel students are never restricted.
export function allowedPapersForProfile(profile) {
  return isYear9CoreStudent(profile) ? CORE_PAPERS : null;
}

// Year 10 Cambridge: a picker choice shows the Core paper and the Extended paper together.
// Each question is one row in public.questions, so a group is a filter, not a copy: no question
// is fetched twice, and no question is shown twice.
export const YEAR10_GROUPS = {
  paper_2: ["paper_1", "paper_2"], // Multiple choice: Core + Extended
  paper_4: ["paper_3", "paper_4"], // Theory: Core + Extended
};

// Which Cambridge track a student is on: "core9" (Year 9), "year10", or "other".
// Admins follow the Year 10 rules, which show everything.
export function cambridgeTrack(profile, board) {
  if (board !== "cambridge_0610" || !profile) return "other";
  if (isYear9CoreStudent(profile)) return "core9";
  if (profile.is_admin === true || profile.role === "admin") return "year10";
  return profile.school_year === "Year 10" ? "year10" : "other";
}

// The questions.paper values a student may see for a picker choice ("" = all of that student's papers).
//   null  -> no restriction (Edexcel, or a choice with no rule)
//   []    -> nothing to show for this choice (e.g. a Year 9 student asking for Paper 2)
//   [...] -> show only questions whose paper is in the list
export function visiblePapers(profile, board, choice = "") {
  const track = cambridgeTrack(profile, board);
  if (track === "core9") {
    if (!choice) return CORE_PAPERS;
    return CORE_PAPERS.includes(choice) ? [choice] : [];
  }
  if (board !== "cambridge_0610") return choice ? [choice] : null;
  if (track === "year10") {
    if (!choice) return ["paper_1", "paper_2", "paper_3", "paper_4", "paper_6"];
    return YEAR10_GROUPS[choice] ?? [choice];
  }
  return choice ? [choice] : ["paper_2", "paper_4", "paper_6"];
}

// Adds the paper filter to a Supabase query on public.questions. `values` comes from visiblePapers.
// Callers handle the [] case themselves, because an empty `in` list is not a useful query.
export function applyPaperFilter(query, values) {
  return values ? query.in("paper", values) : query;
}

// Filters classified questions to recent 4 years (2023-2026) or all archive years (2015-2026).
// Keeps undated PMT topical questions (`year.is.null`) visible in both ranges, and checks both
// numeric `year >= 2023` and `source_code` year tags (e.g. _s23_, _m24_, _w25_, _s26_).
const RECENT_YEAR_OR = [
  "year.gte.2023",
  "year.is.null",
  "source_code.ilike.%_s23_%",
  "source_code.ilike.%_m23_%",
  "source_code.ilike.%_w23_%",
  "source_code.ilike.%_s24_%",
  "source_code.ilike.%_m24_%",
  "source_code.ilike.%_w24_%",
  "source_code.ilike.%_s25_%",
  "source_code.ilike.%_m25_%",
  "source_code.ilike.%_w25_%",
  "source_code.ilike.%_s26_%",
  "source_code.ilike.%_m26_%",
  "source_code.ilike.%_w26_%",
].join(",");

export function applyYearRangeFilter(query, yearRange = "recent") {
  if (yearRange === "all") return query;
  return query.or(RECENT_YEAR_OR);
}

// Lookups that work for any board (used when showing a saved question)
const ALL_PAPERS = BOARDS.flatMap((b) => b.papers);
const ALL_SESSIONS = BOARDS.flatMap((b) => b.sessions);

// Time allowed for a full paper, in minutes. Exam mode counts down from this.
// Papers not listed here (the Edexcel ones) use a stopwatch instead. To give an Edexcel
// paper a countdown, add a line such as  paper_1b: 120,  with the real time from the paper.
export const EXAM_MINUTES = {
  paper_2: 45,
  paper_4: 75,
  paper_6: 60,
  paper_1: 45, // Core multiple choice
  paper_3: 75, // Core theory
};

// Newest first
const THIS_YEAR = new Date().getFullYear();
export const YEARS = Array.from({ length: 12 }, (_, i) => THIS_YEAR - i);

export const paperShort = (value) => ALL_PAPERS.find((p) => p.value === value)?.short ?? value;
export const sessionLabel = (value) =>
  ALL_SESSIONS.find((s) => s.value === value)?.label ?? value;

// Accepts a YouTube link (watch, youtu.be, embed, shorts) or a bare 11-character ID.
// Returns the video ID, or null. Only a validated ID is ever put into the embed URL.
export function getYouTubeId(input) {
  const s = (input || "").trim();
  if (!s) return null;
  const isId = (v) => typeof v === "string" && /^[\w-]{11}$/.test(v);

  if (isId(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = u.pathname.slice(1).split("/")[0];
      return isId(id) ? id : null;
    }
    if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
      const v = u.searchParams.get("v");
      if (isId(v)) return v;
      const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/);
      if (m) return m[1];
    }
  } catch {
    /* not a URL */
  }
  return null;
}

export function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// Options are stored as [{"key":"A","text":"..."}]; also accept {"A":"..."}.
export function normalizeOptions(options) {
  if (Array.isArray(options)) {
    return options.map((o) => ({ key: String(o.key), text: String(o.text ?? "") }));
  }
  if (options && typeof options === "object") {
    return Object.entries(options).map(([key, text]) => ({ key, text: String(text) }));
  }
  return [];
}