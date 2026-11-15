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
    ],
  },
  edexcel_4bi1: {
    value: "edexcel_4bi1",
    label: "Edexcel IGCSE 4BI1",
    short: "Edexcel 4BI1",
    blurb: "Paper 1B and Paper 2B",
    hasVariants: false,
    sessions: [
      { value: "jan", label: "January" },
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
};

// For the signup picker
export const BOARDS = Object.values(BOARD_CONFIG);

// Falls back to Cambridge only to avoid a crash; the signed-in student's board is always set.
export const configFor = (board) => BOARD_CONFIG[board] ?? BOARD_CONFIG.cambridge_0610;
export const boardLabel = (board) => BOARD_CONFIG[board]?.label ?? "";
export const papersFor = (board) => configFor(board).papers;
export const sessionsFor = (board) => configFor(board).sessions;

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
