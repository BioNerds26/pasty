import { markSchemePlan, parsePoints, pointsToText } from "./markScheme";
import { configFor } from "./practice";
import { convertToWebP } from "./convertToWebP";
import { deriveSourceCode } from "./sourceCode";
import { supabase } from "./supabase";
import { normalizeMatchingOptions } from "./matching";
import { normalizeTickTableOptions } from "./tickTable";
import { structuredFormatOptions } from "./formatPayload";
import { JSON_OPTION_FORMATS, ruleMarkedKind } from "./writtenFormats";

export const BUCKET = "question-images";
export const MAX_IMAGE_MB = 5;

export const DEFAULT_TICK_TABLE = {
  statementHeader: "Statement",
  columns: ["Tick (✓)"],
  onePerRow: false,
  scoringMode: "net_ticks",
  maxTicks: "",
  rows: [
    { text: "", correct: [] },
    { text: "", correct: [] },
    { text: "", correct: [] },
  ],
};

export const DEFAULT_MATCHING = {
  leftHeader: "",
  rightHeader: "",
  left: ["", "", ""],
  right: ["", "", ""],
  correct: {},
};

/* ------------------------------ images ------------------------------ */

export async function uploadQuestionImage(file, board) {
  const name = file.name || "Pasted image";
  if (!file.type?.startsWith("image/")) throw new Error(`${name}: use a PNG, JPG, WEBP or GIF picture.`);
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
    throw new Error(`${name} is bigger than ${MAX_IMAGE_MB} MB. Make it smaller and try again.`);
  }
  const webp = await convertToWebP(file);
  const unique = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const path = `${board}/${unique}.webp`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, webp, { contentType: "image/webp", cacheControl: "31536000" });
  if (error) throw new Error(`${name}: ${error.message}`);
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/* ------------------------------ the form ------------------------------ */

export const fixedFormat = (paper) =>
  paper === "paper_2" || paper === "paper_1"
    ? "mcq"
    : paper === "paper_4" || paper === "paper_6" || paper === "paper_3"
      ? "written"
      : null;

export function emptyForm(board = "cambridge_0610") {
  const paper = configFor(board).papers[0].value;
  return {
    board,
    paper,
    format: fixedFormat(paper) ?? "mcq",
    formatOptionsJson: "",
    topicId: "",
    year: "",
    session: "may_jun",
    variant: "",
    questionNumber: "",
    subLabel: "",
    sourceCode: "",
    stem: "",
    stemImages: [],
    options: { A: "", B: "", C: "", D: "" },
    correct: "",
    tickTable: {
      ...DEFAULT_TICK_TABLE,
      columns: [...DEFAULT_TICK_TABLE.columns],
      rows: DEFAULT_TICK_TABLE.rows.map((r) => ({ ...r, correct: [...r.correct] })),
    },
    matching: {
      ...DEFAULT_MATCHING,
      left: [...DEFAULT_MATCHING.left],
      right: [...DEFAULT_MATCHING.right],
      correct: {},
    },
    markScheme: "",
    markSchemeImages: [],
    examinerNotes: "",
    hint: "",
    videoUrl: "",
    maxMarks: "1",
    isFree: false,
    isPublished: true,
  };
}

export function formFromQuestion(q) {
  const options = { A: "", B: "", C: "", D: "" };
  const list = Array.isArray(q.options) ? q.options : [];
  for (const o of list) if (o?.key in options) options[o.key] = o.text ?? "";

  const parsedTable =
    q.format === "tick_table" ? normalizeTickTableOptions(q.options) : null;
  const parsedMatching =
    q.format === "matching" ? normalizeMatchingOptions(q.options) : null;

  return {
    board: q.board,
    paper: q.paper,
    format: q.format,
    // A rule-marked row is 'written' in the column and carries its kind in options.type, so the
    // editor has to read it back out of options rather than only for the structured formats.
    formatOptionsJson:
      (JSON_OPTION_FORMATS.includes(q.format) || ruleMarkedKind(q.options)) &&
      q.options &&
      typeof q.options === "object"
        ? JSON.stringify(q.options, null, 2)
        : "",
    topicId: q.topic_id == null ? "" : String(q.topic_id),
    year: q.year == null ? "" : String(q.year),
    session: q.session ?? "may_jun",
    variant: q.variant == null ? "" : String(q.variant),
    questionNumber: q.question_number == null ? "" : String(q.question_number),
    subLabel: q.sub_label ?? "",
    sourceCode: q.source_code ?? "",
    stem: q.stem ?? "",
    stemImages: q.stem_image_urls ?? [],
    options,
    correct: q.correct_option ?? "",
    tickTable: parsedTable
      ? {
          statementHeader: parsedTable.statementHeader,
          columns: parsedTable.columns,
          onePerRow: parsedTable.onePerRow,
          scoringMode: parsedTable.scoringMode,
          maxTicks: parsedTable.maxTicks ? String(parsedTable.maxTicks) : "",
          rows: parsedTable.rows.length
            ? parsedTable.rows.map((r) => ({ text: r.text, correct: r.correct }))
            : DEFAULT_TICK_TABLE.rows.map((r) => ({ ...r, correct: [...r.correct] })),
        }
      : {
          ...DEFAULT_TICK_TABLE,
          columns: [...DEFAULT_TICK_TABLE.columns],
          rows: DEFAULT_TICK_TABLE.rows.map((r) => ({ ...r, correct: [...r.correct] })),
        },
    matching: parsedMatching
      ? {
          leftHeader: parsedMatching.leftHeader ?? "",
          rightHeader: parsedMatching.rightHeader ?? "",
          left:
            parsedMatching.left.length >= 2
              ? [...parsedMatching.left]
              : [...DEFAULT_MATCHING.left],
          right:
            parsedMatching.right.length >= 2
              ? [...parsedMatching.right]
              : [...DEFAULT_MATCHING.right],
          correct: Object.fromEntries(
            Object.entries(parsedMatching.correct ?? {}).map(([k, v]) => [String(k), String(v)])
          ),
        }
      : {
          ...DEFAULT_MATCHING,
          left: [...DEFAULT_MATCHING.left],
          right: [...DEFAULT_MATCHING.right],
          correct: {},
        },
    markScheme: pointsToText(q) || q.mark_scheme || "",
    markSchemeImages: q.mark_scheme_image_urls ?? [],
    examinerNotes: q.examiner_notes ?? "",
    hint: q.hint ?? "",
    videoUrl: q.video_url ?? "",
    maxMarks: String(q.max_marks ?? 1),
    isFree: Boolean(q.is_free),
    isPublished: Boolean(q.is_published),
  };
}

export function buildPayload(f) {
  const mcq = f.format === "mcq";
  const tickTable = f.format === "tick_table";
  const matching = f.format === "matching";
  // A rule-marked kind is authored inside a written row: format stays the column value the
  // database accepts, and the kind travels in options.type.
  const ruleKind = f.format === "written" ? ruleMarkedKind(f.formatOptionsJson) : "";
  const jsonOptions = JSON_OPTION_FORMATS.includes(f.format) || Boolean(ruleKind);
  const text = (v) => (v.trim() ? v.trim() : null);

  if (!f.topicId) return { error: "Choose a chapter." };
  const hasPicture = f.stemImages.length > 0;
  if (!f.stem.trim() && !hasPicture) return { error: "Type the question text, or add a picture of the question." };

  let options = null;
  if (mcq) {
    options = ["A", "B", "C", "D"].map((key) => ({ key, text: f.options[key].trim() }));
    const filled = options.filter((o) => o.text).length;
    if (filled !== 4 && !(filled === 0 && hasPicture)) {
      return { error: "Fill in all four options A, B, C and D (or leave all four empty if the picture shows them)." };
    }
    if (!f.correct) return { error: "Choose the correct answer." };
  } else if (tickTable) {
    const cleanRows = (f.tickTable?.rows ?? [])
      .map((r) => ({
        text: String(r?.text ?? "").trim(),
        correct: Array.isArray(r?.correct) ? Array.from(new Set(r.correct)) : [],
      }))
      .filter((r) => r.text !== "");

    if (cleanRows.length < 2) {
      return { error: "Add at least 2 non-empty rows to the tick table." };
    }
    const hasAnyCorrect = cleanRows.some((r) => r.correct.length > 0);
    if (!hasAnyCorrect) {
      return { error: "Tick at least one correct box in the table." };
    }

    const parsedMaxTicks = Number(f.tickTable?.maxTicks);
    options = {
      type: "tick_table",
      statementHeader: (f.tickTable?.statementHeader || "Statement").trim() || "Statement",
      columns: (f.tickTable?.columns?.length ? f.tickTable.columns : ["Tick (✓)"]).map(
        (c) => String(c ?? "").trim() || "Tick (✓)"
      ),
      onePerRow: Boolean(f.tickTable?.onePerRow),
      scoringMode: f.tickTable?.scoringMode === "per_row" ? "per_row" : "net_ticks",
      maxTicks: Number.isInteger(parsedMaxTicks) && parsedMaxTicks > 0 ? parsedMaxTicks : null,
      rows: cleanRows,
    };
  } else if (matching) {
    const leftEntries = (f.matching?.left ?? [])
      .map((text, oldIdx) => ({ text: String(text ?? "").trim(), oldIdx }))
      .filter((x) => x.text !== "");
    const rightEntries = (f.matching?.right ?? [])
      .map((text, oldIdx) => ({ text: String(text ?? "").trim(), oldIdx }))
      .filter((x) => x.text !== "");

    if (leftEntries.length < 2) {
      return { error: "Add at least 2 non-empty items on the left side." };
    }
    if (rightEntries.length < 2) {
      return { error: "Add at least 2 non-empty items on the right side." };
    }

    const oldRightToNew = new Map(rightEntries.map((r, newIdx) => [r.oldIdx, newIdx]));
    const cleanCorrect = {};
    for (let i = 0; i < leftEntries.length; i += 1) {
      const entry = leftEntries[i];
      const rawTarget = f.matching?.correct?.[String(entry.oldIdx)];
      if (rawTarget === "" || rawTarget == null) {
        return { error: `Choose the correct match for left item #${i + 1} ("${entry.text}").` };
      }
      const newRightIdx = oldRightToNew.get(Number(rawTarget));
      if (newRightIdx === undefined) {
        return {
          error: `The selected match for left item #${i + 1} ("${entry.text}") is empty. Fill in that right-side item or pick another.`,
        };
      }
      cleanCorrect[String(i)] = newRightIdx;
    }

    options = {
      type: "matching",
      leftHeader: String(f.matching?.leftHeader ?? "").trim(),
      rightHeader: String(f.matching?.rightHeader ?? "").trim(),
      left: leftEntries.map((x) => x.text),
      right: rightEntries.map((x) => x.text),
      correct: cleanCorrect,
    };
  } else if (jsonOptions) {
    const built = structuredFormatOptions(ruleKind || f.format, f.formatOptionsJson, {
      maxMarks: Number(f.maxMarks) || 0,
    });
    if (built.error) return { error: built.error };
    options = built.options;
  }

  const maxMarks = mcq ? 1 : Number(f.maxMarks);
  if (!mcq && (!Number.isInteger(maxMarks) || maxMarks < 1 || maxMarks > 30)) {
    return { error: "Marks must be a whole number from 1 to 30." };
  }

  const year = f.year ? Number(f.year) : null;
  if (f.year && (!Number.isInteger(year) || year < 1990 || year > 2100)) {
    return { error: "Enter a 4-digit year, or leave it blank." };
  }
  const hasVariants = configFor(f.board).hasVariants;

  const isWritten = !mcq && !tickTable && !matching && !jsonOptions;
  const points = isWritten ? parsePoints(f.markScheme) : [];
  const scheme = isWritten ? markSchemePlan({ mark_scheme_points: points, max_marks: maxMarks }) : null;
  // AVP points are shown to the student but never earn a mark, so they do not count here.
  const schemePoints = scheme ? scheme.points.filter((p) => !p.avp).length : 0;
  if (isWritten && !scheme.groups.length && schemePoints > 0 && schemePoints < maxMarks) {
    return {
      error: `Max marks is ${maxMarks} but there are only ${schemePoints} mark scheme points. Students could never reach full marks. Add more points or lower the max marks.`,
    };
  }
  if (isWritten && scheme.problems.length > 0) {
    return {
      error: `This mark scheme cannot be scored as written. ${scheme.problems.join(" ")}`,
    };
  }

  return {
    payload: {
      board: f.board,
      paper: f.paper,
      format: f.format,
      topic_id: Number(f.topicId),
      year,
      session: year ? f.session : null,
      variant: hasVariants && year && f.variant ? Number(f.variant) : null,
      question_number: f.questionNumber ? Number(f.questionNumber) : null,
      sub_label: text(f.subLabel),
      // The code the bank matches rows to a paper by. Derived from the fields above when the
      // admin leaves it empty, and left null when there is nothing to derive it from.
      source_code: text(f.sourceCode) || deriveSourceCode(f) || null,
      stem: f.stem.trim(),
      stem_image_urls: f.stemImages,
      options,
      // A bank-selection key is also the row's correct_option, so every reader that only knows
      // about correct_option (guest migration, stats) still sees the right answer.
      correct_option: mcq ? f.correct : ruleKind === "bank_selection" ? (options?.accepted?.[0] ?? null) : null,
      mark_scheme: isWritten ? text(f.markScheme) : null,
      mark_scheme_points: points,
      mark_scheme_image_urls: isWritten ? f.markSchemeImages : [],
      examiner_notes: text(f.examinerNotes),
      hint: text(f.hint),
      video_url: text(f.videoUrl),
      max_marks: maxMarks,
      is_free: f.isFree,
      is_published: f.isPublished,
    },
  };
}

export function nextQuestionForm(f) {
  const next = f.questionNumber && /^\d+$/.test(f.questionNumber) ? String(Number(f.questionNumber) + 1) : "";
  return {
    ...emptyForm(f.board),
    paper: f.paper,
    format: f.format,
    topicId: f.topicId,
    year: f.year,
    session: f.session,
    variant: f.variant,
    isFree: f.isFree,
    isPublished: f.isPublished,
    questionNumber: next,
    maxMarks: f.format === "mcq" ? "1" : "",
  };
}
