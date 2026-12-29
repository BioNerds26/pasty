import { buildPayload } from "./admin";
import {
  JSON_OPTION_FORMATS,
  importFormatError,
  resolveImportFormat,
} from "./writtenFormats";
import { BOARD_CONFIG, configFor, sessionLabel } from "./practice";
import { markOpenSetLines } from "./markScheme";

// Bulk question import: read a JSON or CSV file, check every row, and turn the good rows
// into payloads for ONE insert into the questions table.

export const MAX_ROWS = 500;

export const TEMPLATE_COLUMNS = [
  "board",
  "paper_type",
  "format",
  "chapter_id",
  "year",
  "session",
  "variant",
  "question_number",
  "question_text",
  "options",
  "correct_answer",
  "max_marks",
  "mark_scheme_points",
  "video_url",
];

/* ------------------------------ templates ------------------------------ */

// Sample rows. `ids` = a real chapter id for each board (so the sample imports as it is).
function sampleRows(ids = {}) {
  return [
    {
      board: "cambridge_0610",
      paper_type: "paper_2",
      chapter_id: ids.cambridge_0610 ?? 1,
      year: 2023,
      session: "may_jun",
      variant: 2,
      question_number: 1,
      question_text: "Which organelle is the site of aerobic respiration in a cell?",
      options: [
        { key: "A", text: "Mitochondrion" },
        { key: "B", text: "Nucleus" },
        { key: "C", text: "Ribosome" },
        { key: "D", text: "Chloroplast" },
      ],
      correct_answer: "A",
      max_marks: 1,
      mark_scheme_points: [],
      video_url: "",
    },
    {
      board: "cambridge_0610",
      paper_type: "paper_4",
      chapter_id: ids.cambridge_0610 ?? 1,
      year: 2023,
      session: "may_jun",
      variant: 2,
      question_number: 2,
      question_text: "Describe how a plant cell is different from an animal cell.",
      options: [],
      correct_answer: "",
      max_marks: 3,
      mark_scheme_points: [
        "plant cell has a [cell wall]; animal cell does not",
        "plant cell has [chloroplasts]; animal cell does not",
        "plant cell has a large [permanent vacuole]; animal cell does not",
      ],
      video_url: "",
    },
    {
      board: "edexcel_4bi1",
      paper_type: "paper_1b",
      chapter_id: ids.edexcel_4bi1 ?? 1,
      year: 2022,
      session: "jan",
      variant: "",
      question_number: 3,
      question_text: "State the function of the cell membrane.",
      options: [],
      correct_answer: "",
      max_marks: 2,
      mark_scheme_points: ["controls what enters and leaves the cell", "partially / selectively permeable"],
      video_url: "",
    },
  ];
}

export const templateJson = (ids) => JSON.stringify(sampleRows(ids), null, 2);

const csvCell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// In a CSV the list columns are written with | between the items
export function templateCsv(ids) {
  const lines = [TEMPLATE_COLUMNS.join(",")];
  for (const row of sampleRows(ids)) {
    lines.push(
      TEMPLATE_COLUMNS.map((col) => {
        const v = row[col];
        if (col === "options") return csvCell(v.map((o) => o.text).join("|"));
        if (col === "mark_scheme_points") return csvCell(v.join("|"));
        return csvCell(v);
      }).join(",")
    );
  }
  return lines.join("\r\n") + "\r\n";
}

/* ------------------------------ reading the file ------------------------------ */

// Minimal CSV reader: quoted cells, "" for a quote, new lines inside quotes, BOM, , or ; separator.
export function parseCsv(text) {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = (firstLine.match(/;/g) ?? []).length > (firstLine.match(/,/g) ?? []).length ? ";" : ",";

  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }

  const nonEmpty = rows.filter((r) => r.some((v) => v.trim() !== ""));
  if (nonEmpty.length < 2) return [];
  const header = nonEmpty[0].map(headerKey);
  return nonEmpty.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? "").trim()])));
}

const headerKey = (h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_");

// JSON or CSV text -> { rows } or { error }
export function parseInput(text) {
  const t = text.trim();
  if (!t) return { error: "Paste your questions or choose a file first." };

  let rows;
  if (t.startsWith("[") || t.startsWith("{")) {
    let data;
    try {
      data = JSON.parse(t);
    } catch (err) {
      return { error: `This is not valid JSON (${err.message}). Compare it with the sample template.` };
    }
    rows = Array.isArray(data) ? data : Array.isArray(data?.questions) ? data.questions : null;
    if (!rows) return { error: "The JSON must be a list of questions: [ { ... }, { ... } ]." };
    rows = rows.map((r) =>
      r && typeof r === "object" && !Array.isArray(r)
        ? Object.fromEntries(Object.entries(r).map(([k, v]) => [headerKey(k), v]))
        : null
    );
  } else {
    rows = parseCsv(t);
  }

  if (rows.length === 0) return { error: "No questions found. A CSV needs a header row and at least one question." };
  if (rows.length > MAX_ROWS) return { error: `That is ${rows.length} questions. Import up to ${MAX_ROWS} at a time.` };
  return { rows };
}

/* ------------------------------ cleaning up values ------------------------------ */

const blank = (v) => v == null || (typeof v === "string" && v.trim() === "");
const str = (v) => (v == null ? "" : String(v).trim());
const compact = (v) => str(v).toLowerCase().replace(/[^a-z0-9]/g, "");

function normBoard(v) {
  const s = str(v).toLowerCase();
  if (!s) return null;
  if (s.includes("0625")) return "cambridge_0625";
  if (s.includes("0620")) return "cambridge_0620";
  if (s.includes("cambridge") || s.includes("0610") || s === "cie" || s === "caie") return "cambridge_0610";
  if (s.includes("edexcel") || s.includes("4bi1") || s.includes("pearson")) return "edexcel_4bi1";
  return null;
}

// "Paper 2", "P2", "2", "paper_2", "1B" ... -> the paper value for that board
function normPaper(v, board) {
  const k = compact(v).replace(/^paper/, "").replace(/^p/, "");
  if (!k) return null;
  return configFor(board).papers.find((p) => p.value.replace("paper_", "") === k)?.value ?? null;
}

const SESSION_ALIASES = {
  febmar: "feb_mar", febmarch: "feb_mar", fm: "feb_mar", feb: "feb_mar", february: "feb_mar", march: "feb_mar",
  mayjun: "may_jun", mayjune: "may_jun", mj: "may_jun", may: "may_jun", june: "may_jun", jun: "may_jun",
  octnov: "oct_nov", octobernovember: "oct_nov", on: "oct_nov", oct: "oct_nov", nov: "oct_nov",
  october: "oct_nov", november: "oct_nov",
  jan: "jan", january: "jan",
};
const normSession = (v) => SESSION_ALIASES[compact(v)] ?? null;

function normBool(v, fallback) {
  if (blank(v)) return fallback;
  if (typeof v === "boolean") return v;
  const s = compact(v);
  if (["true", "yes", "y", "1"].includes(s)) return true;
  if (["false", "no", "n", "0"].includes(s)) return false;
  return fallback;
}

// A list given as a real array, or as text separated by | or new lines
function toList(v) {
  if (Array.isArray(v)) return v.map((x) => str(x)).filter(Boolean);
  const s = str(v);
  if (!s) return [];
  if (s.startsWith("[")) {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) return parsed.map((x) => str(x)).filter(Boolean);
    } catch {
      /* fall through: treat it as plain text */
    }
  }
  return s.split(/\||\r?\n/).map((x) => x.trim()).filter(Boolean);
}

// -> { A, B, C, D } (text) from many shapes, or { error }
function readOptions(raw) {
  const out = { A: "", B: "", C: "", D: "" };
  const keys = ["A", "B", "C", "D"];

  let v = raw.options;
  if (typeof v === "string" && /^\s*[[{]/.test(v)) {
    try {
      v = JSON.parse(v);
    } catch {
      return { error: "The options column looks like JSON but cannot be read." };
    }
  }

  if (Array.isArray(v)) {
    const objects = v.length > 0 && v.every((o) => o && typeof o === "object");
    if (objects) {
      for (const o of v) {
        const key = str(o.key).toUpperCase();
        if (!keys.includes(key)) return { error: "Each option needs a key of A, B, C or D." };
        out[key] = str(o.text);
      }
    } else {
      const texts = toList(v);
      if (texts.length > 4) return { error: "A multiple choice question has 4 options (A to D)." };
      texts.forEach((t, i) => (out[keys[i]] = t));
    }
  } else if (v && typeof v === "object") {
    for (const [k, t] of Object.entries(v)) {
      const key = k.toUpperCase();
      if (!keys.includes(key)) return { error: "Each option needs a key of A, B, C or D." };
      out[key] = str(t);
    }
  } else if (!blank(v)) {
    const texts = toList(v);
    if (texts.length > 4) return { error: "A multiple choice question has 4 options (A to D)." };
    // "A) text|B) text|..." -> drop the letters when every part has one
    const lettered = texts.every((t) => /^[A-Da-d][).:]\s+/.test(t));
    texts.forEach((t, i) => (out[keys[i]] = lettered ? t.replace(/^[A-Da-d][).:]\s+/, "") : t));
  }

  // Separate columns are fine too: option_a ... option_d
  for (const key of keys) {
    const t = raw[`option_${key.toLowerCase()}`];
    if (!blank(t)) out[key] = str(t);
  }
  return { options: out };
}

const hasOptions = (o) => Object.values(o).some(Boolean);

/* ------------------------------ one row -> form ------------------------------ */

// Returns { form } or { error }. The form is the same shape the Question Uploader uses,
// so buildPayload() does the final checking and the saved data is identical.
export function rowToForm(raw, topics) {
  const board = normBoard(raw.board);
  if (!board) return { error: 'Board must be "cambridge_0610", "cambridge_0625", "cambridge_0620" or "edexcel_4bi1".' };

  const paper = normPaper(raw.paper_type ?? raw.paper, board);
  if (!paper) {
    const allowed = BOARD_CONFIG[board].papers.map((p) => p.value).join(", ");
    return { error: `Paper must be one of: ${allowed}.` };
  }

  // Chapter: by id (as the template does) or by chapter number
  const boardTopics = topics.filter((t) => t.board === board);
  let topic = null;
  const idValue = raw.chapter_id ?? raw.topic_id;
  if (!blank(idValue)) {
    topic = boardTopics.find((t) => String(t.id) === str(idValue));
    if (!topic) return { error: `Chapter id ${str(idValue)} does not exist for this board. See the chapter list below.` };
  } else if (!blank(raw.chapter_number)) {
    topic = boardTopics.find((t) => String(t.chapter_number) === str(raw.chapter_number));
    if (!topic) return { error: `Chapter number ${str(raw.chapter_number)} does not exist for this board.` };
  } else {
    return { error: "Add a chapter_id (see the chapter list below)." };
  }

  const opts = readOptions(raw);
  if (opts.error) return { error: opts.error };

  const correctText = str(raw.correct_answer ?? raw.correct_option).toUpperCase();
  const correct = correctText ? (correctText.match(/^[A-D]/)?.[0] ?? "") : "";
  if (correctText && !correct) return { error: "Correct answer must be A, B, C or D." };

  // Type of question: fixed for Cambridge, chosen from the data for Edexcel.
  // On a written paper the row's own format is honoured when the importer can fill it,
  // and falls back to written only when it is missing or not recognised.
  // A row that names a format the importer cannot build is refused, not quietly downgraded:
  // a downgraded tick table would land on the site with no table in it.
  const formatProblem = importFormatError(paper, raw.format);
  if (formatProblem) return { error: formatProblem };

  const resolved = resolveImportFormat(paper, raw.format);
  let format;
  if (resolved) {
    format = resolved;
  } else {
    const f = compact(raw.format);
    if (f === "mcq" || f === "written") format = f;
    else format = hasOptions(opts.options) || correct ? "mcq" : "written";
  }

  let year = "";
  if (!blank(raw.year)) {
    year = str(raw.year);
    if (!/^\d{4}$/.test(year)) return { error: "Year must be 4 digits, for example 2023." };
  }

  let session = "may_jun";
  if (year) {
    if (blank(raw.session)) return { error: "Add a session when a year is given (for example may_jun)." };
    const s = normSession(raw.session);
    if (!s || !configFor(board).sessions.some((x) => x.value === s)) {
      const allowed = configFor(board).sessions.map((x) => x.value).join(", ");
      return { error: `Session must be one of: ${allowed}.` };
    }
    session = s;
  }

  let variant = "";
  if (!blank(raw.variant) && configFor(board).hasVariants) {
    variant = str(raw.variant).replace(/^v(ariant)?\s*/i, "");
    if (!/^[1-3]$/.test(variant)) return { error: "Variant must be 1, 2 or 3." };
  }

  let questionNumber = "";
  if (!blank(raw.question_number)) {
    questionNumber = str(raw.question_number);
    if (!/^\d+$/.test(questionNumber) || Number(questionNumber) < 1) {
      return { error: "Question number must be a whole number, for example 4." };
    }
  }

  // A printed placeholder ("AVP", "AVP e.g. obesity", "any one of: A / B / C") is not something a
  // student writes. It is marked as an open-set point here, at the import, with the same classifier
  // the admin box uses, so an imported row and a hand-typed one land the same way and cannot drift.
  const points = format === "mcq" ? [] : markOpenSetLines(toList(raw.mark_scheme_points));
  // Every format whose answer shape is a JSON object the admin form also edits: the three
  // structured written formats and the complete table, which carries its columns, rows and cells.
  const structured = JSON_OPTION_FORMATS.includes(format);
  let maxMarks = "1";
  if (format === "written" || structured) {
    if (!blank(raw.max_marks)) maxMarks = str(raw.max_marks);
    else if (format === "written" && points.length) maxMarks = String(Math.min(points.length, 30)); // not given: one mark per point
    else return { error: `Add max_marks for a ${format === "written" ? "written" : format} question.` };
  }

  // Structured formats carry their answer shape as JSON, the same object the admin form edits.
  const rawFormatOptions = raw.format_options;
  const formatOptionsJson = structured
    ? typeof rawFormatOptions === "string"
      ? rawFormatOptions
      : JSON.stringify(rawFormatOptions ?? {})
    : "";

  const imageUrl = str(raw.image_url);
  if (imageUrl && !/^https:\/\/\S+$/i.test(imageUrl)) return { error: "image_url must be a full https:// link." };

  const videoUrl = str(raw.video_url);
  if (videoUrl && !/^https?:\/\/\S+$/i.test(videoUrl)) return { error: "video_url must be a full link (https://...)." };

  return {
    form: {
      board,
      paper,
      format,
      topicId: String(topic.id),
      year,
      session,
      variant,
      questionNumber,
      subLabel: str(raw.sub_label),
      sourceCode: str(raw.source_code),
      stem: str(raw.question_text ?? raw.stem),
      stemImages: imageUrl ? [imageUrl] : [],
      options: opts.options,
      correct,
      markScheme: points.join("\n"),
      formatOptionsJson,
      markSchemeImages: [],
      examinerNotes: str(raw.examiner_notes),
      hint: str(raw.hint),
      videoUrl,
      maxMarks,
      isFree: normBool(raw.is_free, false),
      isPublished: normBool(raw.is_published, true),
    },
  };
}

/* ------------------------------ all rows ------------------------------ */

// topics: [{ id, board, chapter_number, title }] for both boards.
// Returns one result per row: { index, raw, form, payload, errors: [] }
export function validateRows(rawRows, topics) {
  const seen = new Map(); // duplicate check inside the file
  return rawRows.map((raw, i) => {
    const result = { index: i + 1, raw: raw ?? {}, form: null, payload: null, errors: [] };
    if (!raw) {
      result.errors.push("This row is not a question object.");
      return result;
    }

    const { form, error } = rowToForm(raw, topics);
    if (error) {
      result.errors.push(error);
      return result;
    }
    result.form = form;

    const { error: problem, payload } = buildPayload(form);
    if (problem) {
      result.errors.push(problem);
      return result;
    }

    if (payload.year && payload.question_number) {
      const key = [payload.board, payload.paper, payload.year, payload.session, payload.variant ?? "", payload.question_number, payload.sub_label ?? ""].join("|");
      if (seen.has(key)) {
        result.errors.push(`Same paper, year, session and question number as row ${seen.get(key)}.`);
        return result;
      }
      seen.set(key, i + 1);
    }

    result.payload = payload;
    return result;
  });
}

// Short text for the preview table
export function describeRow(r) {
  const f = r.form;
  if (!f) {
    const board = normBoard(r.raw.board);
    return { where: board ? configFor(board).short : str(r.raw.board) || "?", text: str(r.raw.question_text ?? r.raw.stem) };
  }
  const bits = [configFor(f.board).short, configFor(f.board).papers.find((p) => p.value === f.paper)?.short];
  const when = f.year ? `${sessionLabel(f.session)} ${f.year}${f.variant ? ` v${f.variant}` : ""}` : "";
  return {
    where: bits.filter(Boolean).join(" · "),
    when,
    number: f.questionNumber,
    text: f.stem,
    hasPicture: f.stemImages.length > 0,
    answer: f.format === "mcq" ? f.correct : `${f.maxMarks} mark${f.maxMarks === "1" ? "" : "s"}`,
    format: f.format,
  };
}
