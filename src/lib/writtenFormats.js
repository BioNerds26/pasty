// src/lib/writtenFormats.js
//
// Which answer formats a paper may hold, and how an imported row's own format is read.
// Kept separate from admin.js so the rules can be tested without a Supabase client.

import { validateBankSelection } from "./bankSelection.js";

export const FORMAT_LABELS = {
  mcq: "Multiple choice",
  written: "Written",
  tick_table: "Tick-box table (Auto-graded)",
  matching: "Line matching (Auto-graded)",
  complete_table: "Complete table (Auto-graded)",
  distinct_answers: "Two or more distinct answers (Auto-graded)",
  numeric: "Number with a unit (Auto-graded)",
  comparison: "Paired comparison (Auto-graded)",
  bank_selection: "Pick from a printed list (Auto-graded)",
};

// Formats that replace the free-text box on a written paper.
export const STRUCTURED_WRITTEN_FORMATS = ["distinct_answers", "numeric", "comparison"];

// Formats whose settings the admin writes as one JSON object in the form, and that buildPayload
// reads through structuredFormatOptions(). complete_table is here rather than in
// STRUCTURED_WRITTEN_FORMATS because its own editor is the table itself, not a mark-scheme box.
export const JSON_OPTION_FORMATS = [...STRUCTURED_WRITTEN_FORMATS, "complete_table", "bank_selection"];

// Everything an admin may pick for a written paper. This is the `format` column, and the column is
// an enum in the database: a value that is not in question_format cannot be saved at all. So the
// rule-marked kinds are not here. A bank-selection question is a written row whose kind lives in
// options.type, which is what the card reads before it looks at format.
export const WRITTEN_PAPER_FORMATS = [
  "written",
  "tick_table",
  "matching",
  "complete_table",
  ...STRUCTURED_WRITTEN_FORMATS,
];

// Every value the database's question_format enum accepts. Nothing may be saved with a format
// outside this list: the enum rejects the whole insert, not just the column. A rule-marked kind is
// not here, which is why it travels in options.type instead.
export const DB_QUESTION_FORMATS = [
  "mcq",
  "written",
  "tick_table",
  "matching",
  "mcq_table",
  "complete_table",
  "label_diagram",
];

// The kinds that are graded by rules, kept inside options.type on a written row.
export const RULE_MARKED_KINDS = ["bank_selection"];

// The answer-type choices for a written row. Empty is the ordinary free-text answer.
export const ANSWER_KIND_LABELS = {
  "": "Free text (marked against the mark scheme)",
  bank_selection: "Pick from a printed list (Auto-graded)",
};

// The rule-marked kind an options object or a format-options JSON string carries, or "".
export function ruleMarkedKind(optionsOrJson) {
  let value = optionsOrJson;
  if (typeof value === "string") {
    const raw = value.trim();
    if (!raw) return "";
    try {
      value = JSON.parse(raw);
    } catch {
      return "";
    }
  }
  const type = String(value?.type ?? "").trim();
  return RULE_MARKED_KINDS.includes(type) ? type : "";
}

// Formats a bulk import row may claim and actually get. The importer can only fill the
// option shapes it understands, so the older structured formats are not honoured here.
export const IMPORT_HONOURED_FORMATS = ["written", ...STRUCTURED_WRITTEN_FORMATS, "complete_table"];

const MCQ_PAPERS = ["paper_1", "paper_2"];
const WRITTEN_PAPERS = ["paper_3", "paper_4", "paper_6"];

export const isMcqPaper = (paper) => MCQ_PAPERS.includes(paper);
export const isWrittenPaper = (paper) => WRITTEN_PAPERS.includes(paper);

// "Distinct answers", "distinct-answers", "distinctAnswers" -> "distinct_answers"
export function normalizeFormatName(value) {
  const s = String(value ?? "").trim().toLowerCase();
  if (!s) return "";
  const k = s.replace(/[^a-z0-9]/g, "");
  const map = {
    mcq: "mcq",
    mcqtable: "mcq_table",
    written: "written",
    ticktable: "tick_table",
    matching: "matching",
    completetable: "complete_table",
    distinctanswers: "distinct_answers",
    distinct: "distinct_answers",
    numeric: "numeric",
    number: "numeric",
    calculation: "numeric",
    comparison: "comparison",
    compare: "comparison",
    comparisonpairs: "comparison",
  };
  return map[k] ?? "";
}

// The format an imported row gets.
//   MCQ paper       -> always mcq, whatever the row says
//   written paper   -> the row's own format when the importer can fill it, else written
//   any other paper -> null, so the caller keeps its own rule (Edexcel)
export function resolveImportFormat(paper, rowFormat) {
  if (isMcqPaper(paper)) return "mcq";
  if (isWrittenPaper(paper)) {
    const f = normalizeFormatName(rowFormat);
    return IMPORT_HONOURED_FORMATS.includes(f) ? f : "written";
  }
  return null;
}

// Formats a row may name that the importer cannot build. Importing one of these used to
// fall back to written, which saved a question with no table and no lines and looked like a
// written question on the site. Refusing is the honest outcome: the admin adds it in the form.
//
// complete_table is no longer on this list: a row can carry its table as format_options JSON, the
// same object the admin form edits, and buildPayload checks it with validateCompleteTableOptions
// before anything is saved, so a row whose table is unusable is refused with the reason.
export const IMPORT_UNSUPPORTED_FORMATS = ["mcq", "mcq_table", "tick_table", "matching"];

// The error text for a row that names a format the importer cannot fill, or "" when there is
// nothing wrong. A missing or unrecognised format is not an error: it is "no opinion", and
// the row imports as written, exactly as before.
export function importFormatError(paper, rowFormat) {
  if (!isWrittenPaper(paper)) return "";
  const f = normalizeFormatName(rowFormat);
  if (!f || !IMPORT_UNSUPPORTED_FORMATS.includes(f)) return "";
  return `This row asks for the "${f}" format. The importer cannot build that format from a row yet, so it would save a question with nothing in it. Add this question in the admin form, or remove the format to import it as written.`;
}

export function formatOptionsForPaper(paper) {
  if (isMcqPaper(paper)) return [];
  if (isWrittenPaper(paper)) return WRITTEN_PAPER_FORMATS;
  return ["mcq", "written", "tick_table", "matching"];
}

export function defaultFormatForPaper(paper) {
  if (isMcqPaper(paper)) return "mcq";
  if (isWrittenPaper(paper)) return "written";
  return "mcq";
}

// Moving the paper select must not silently drop a format the admin chose.
export function nextFormatForPaper(paper, current) {
  if (isMcqPaper(paper)) return "mcq";
  if (isWrittenPaper(paper)) {
    return WRITTEN_PAPER_FORMATS.includes(current) ? current : "written";
  }
  return current || "mcq";
}

export function parseFormatOptions(text) {
  const raw = String(text ?? "").trim();
  if (!raw) return { error: "Paste the format settings as a JSON object." };
  let value;
  try {
    value = JSON.parse(raw);
  } catch (err) {
    return { error: `Format settings are not valid JSON (${err.message}).` };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "Format settings must be a JSON object: { ... }." };
  }
  return { value };
}

const isPosInt = (v) => Number.isInteger(v) && v > 0;
const textList = (v) =>
  Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : [];

// Checks a structured format's options against the question's own max_marks, so a row can
// never be saved where the student cannot reach full marks.
export function validateFormatOptions(format, options, { maxMarks = 0 } = {}) {
  const o = options && typeof options === "object" ? options : {};
  const cap = Number(maxMarks) || 0;

  if (format === "distinct_answers") {
    const items = Array.isArray(o.items) ? o.items : [];
    if (!items.length) {
      return { ok: false, error: "distinct_answers needs at least one accepted item in items[]." };
    }
    for (let i = 0; i < items.length; i += 1) {
      if (!textList(items[i]?.accepted).length) {
        return { ok: false, error: `Item ${i + 1} needs a non-empty accepted[] list.` };
      }
    }
    const slots = o.slots == null ? cap || items.length : Number(o.slots);
    if (!isPosInt(slots)) return { ok: false, error: "slots must be a whole number of boxes." };
    if (cap && slots < cap) {
      return {
        ok: false,
        error: `max_marks is ${cap} but there are only ${slots} boxes: a student could never reach full marks.`,
      };
    }
    return {
      ok: true,
      value: {
        ...o,
        slots,
        items: items.map((it) => {
          const accepted = textList(it.accepted);
          return {
            id: String(it.id ?? "").trim() || accepted[0],
            accepted,
            displayAnswer: String(it.displayAnswer ?? "").trim() || accepted[0],
          };
        }),
      },
    };
  }

  if (format === "numeric") {
    if (!Number.isFinite(Number(o.value))) {
      return { ok: false, error: "numeric needs a numeric value." };
    }
    const valueMarks = o.valueMarks == null ? 1 : Number(o.valueMarks);
    const unitMarks = o.unitMarks == null ? 0 : Number(o.unitMarks);
    const workingMarks = o.workingMarks == null ? 0 : Number(o.workingMarks);
    if (!isPosInt(valueMarks)) return { ok: false, error: "valueMarks must be a whole number of 1 or more." };
    if (!Number.isInteger(unitMarks) || unitMarks < 0) return { ok: false, error: "unitMarks must be 0 or a whole number." };
    if (!Number.isInteger(workingMarks) || workingMarks < 0) return { ok: false, error: "workingMarks must be 0 or a whole number." };
    if (unitMarks > 0 && !textList(o.unitAccepted).length && !String(o.unit ?? "").trim()) {
      return { ok: false, error: "A unit mark needs a unit or a unitAccepted[] list." };
    }
    if (cap && valueMarks + unitMarks + workingMarks !== cap) {
      return {
        ok: false,
        error: `valueMarks ${valueMarks} + unitMarks ${unitMarks} + workingMarks ${workingMarks} must equal max_marks ${cap}.`,
      };
    }
    return { ok: true, value: { ...o, value: Number(o.value), valueMarks, unitMarks, workingMarks } };
  }

  if (format === "comparison") {
    const groups = Array.isArray(o.groups) ? o.groups : [];
    if (!groups.length) return { ok: false, error: "comparison needs at least one group in groups[]." };
    let caps = 0;
    for (let gi = 0; gi < groups.length; gi += 1) {
      const g = groups[gi] ?? {};
      const mode = g.mode === "pair" ? "pair" : "single";
      const items = Array.isArray(g.items) ? g.items : [];
      if (!items.length) return { ok: false, error: `Group ${gi + 1} has no items.` };
      for (let ii = 0; ii < items.length; ii += 1) {
        if (mode === "pair") {
          if (!textList(items[ii]?.left).length || !textList(items[ii]?.right).length) {
            return { ok: false, error: `Group ${gi + 1} item ${ii + 1} needs both left[] and right[].` };
          }
        } else if (!textList(items[ii]?.accepted).length) {
          return { ok: false, error: `Group ${gi + 1} item ${ii + 1} needs accepted[].` };
        }
      }
      caps += Number(g.cap) > 0 ? Number(g.cap) : items.length;
    }
    if (cap && caps < cap) {
      return {
        ok: false,
        error: `The group caps add up to ${caps}, so max_marks ${cap} can never be reached.`,
      };
    }
    return { ok: true, value: { ...o, groups } };
  }

  if (format === "bank_selection") {
    const checked = validateBankSelection(o, { maxMarks: cap });
    if (!checked.ok) return { ok: false, error: checked.error };
    const accepted = textList(o.accepted);
    if (!accepted.length) return { ok: false, error: "Pick the key this part accepts." };
    const keys = (Array.isArray(o.bank) ? o.bank : []).map((item) => String(item?.key ?? ""));
    for (const key of accepted) {
      if (!keys.includes(key)) {
        return { ok: false, error: `The accepted key "${key}" is not in the bank.` };
      }
    }
    return { ok: true, value: { ...o, accepted } };
  }

  return { ok: false, error: `Unknown format: ${format}.` };
}
