export const BOARDS = [
  { value: "cambridge_0610", label: "Cambridge 0610" },
  { value: "edexcel_4bi1", label: "Edexcel 4BI1" },
];

export const PAPERS = [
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
];

export const SESSIONS = [
  { value: "feb_mar", label: "Feb/March" },
  { value: "may_jun", label: "May/June" },
  { value: "oct_nov", label: "Oct/Nov" },
];

// Newest first
const THIS_YEAR = new Date().getFullYear();
export const YEARS = Array.from({ length: 12 }, (_, i) => THIS_YEAR - i);

export const paperShort = (value) => PAPERS.find((p) => p.value === value)?.short ?? value;
export const sessionLabel = (value) =>
  SESSIONS.find((s) => s.value === value)?.label ?? value;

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
