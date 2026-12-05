import { parsePoints, pointsOf } from "./markScheme";
import { configFor } from "./practice";
import { convertToWebP } from "./convertToWebP";
import { supabase } from "./supabase";

export const BUCKET = "question-images";
export const MAX_IMAGE_MB = 5;

/* ------------------------------ images ------------------------------ */

// Converts one picture to WebP in the browser, uploads it to the public bucket,
// and returns its public URL. Every stored picture is .webp.
export async function uploadQuestionImage(file, board) {
  const name = file.name || "Pasted image";
  if (!file.type?.startsWith("image/")) throw new Error(`${name}: use a PNG, JPG, WEBP or GIF picture.`);
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
    throw new Error(`${name} is bigger than ${MAX_IMAGE_MB} MB. Make it smaller and try again.`);
  }
  // Throws a clear, named error if the picture cannot be converted. It never uploads the raw file.
  const webp = await convertToWebP(file);
  // timestamp + a few random characters, so two pictures never share a name
  const unique = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const path = `${board}/${unique}.webp`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, webp, { contentType: "image/webp", cacheControl: "31536000" });
  if (error) throw new Error(`${name}: ${error.message}`);
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/* ------------------------------ the form ------------------------------ */

// Cambridge papers have a fixed type. Edexcel papers can be either, so the admin picks.
// Paper 1 (Core) is multiple choice, Paper 3 (Core) is theory.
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
    topicId: "",
    year: "",
    session: "may_jun",
    variant: "",
    questionNumber: "",
    subLabel: "",
    stem: "",
    stemImages: [],
    options: { A: "", B: "", C: "", D: "" },
    correct: "",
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

// Turns a saved question back into form values (for Edit)
export function formFromQuestion(q) {
  const options = { A: "", B: "", C: "", D: "" };
  const list = Array.isArray(q.options) ? q.options : [];
  for (const o of list) if (o?.key in options) options[o.key] = o.text ?? "";
  return {
    board: q.board,
    paper: q.paper,
    format: q.format,
    topicId: q.topic_id == null ? "" : String(q.topic_id),
    year: q.year == null ? "" : String(q.year),
    session: q.session ?? "may_jun",
    variant: q.variant == null ? "" : String(q.variant),
    questionNumber: q.question_number == null ? "" : String(q.question_number),
    subLabel: q.sub_label ?? "",
    stem: q.stem ?? "",
    stemImages: q.stem_image_urls ?? [],
    options,
    correct: q.correct_option ?? "",
    // checklist points come back as one per line; older questions show their plain text
    markScheme: pointsOf(q).length ? pointsOf(q).join("\n") : q.mark_scheme ?? "",
    markSchemeImages: q.mark_scheme_image_urls ?? [],
    examinerNotes: q.examiner_notes ?? "",
    hint: q.hint ?? "",
    videoUrl: q.video_url ?? "",
    maxMarks: String(q.max_marks ?? 1),
    isFree: Boolean(q.is_free),
    isPublished: Boolean(q.is_published),
  };
}

// Checks the form and returns { error } or { payload } ready for the questions table.
export function buildPayload(f) {
  const mcq = f.format === "mcq";
  const text = (v) => (v.trim() ? v.trim() : null);

  if (!f.topicId) return { error: "Choose a chapter." };
  // The text can be left out when a picture already contains the question
  const hasPicture = f.stemImages.length > 0;
  if (!f.stem.trim() && !hasPicture) return { error: "Type the question text, or add a picture of the question." };

  let options = null;
  if (mcq) {
    options = ["A", "B", "C", "D"].map((key) => ({ key, text: f.options[key].trim() }));
    const filled = options.filter((o) => o.text).length;
    // All four typed, or none typed when the picture already shows the options
    if (filled !== 4 && !(filled === 0 && hasPicture)) {
      return { error: "Fill in all four options A, B, C and D (or leave all four empty if the picture shows them)." };
    }
    if (!f.correct) return { error: "Choose the correct answer." };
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

  // One mark scheme point per line. Students tick them, up to the max marks.
  const points = mcq ? [] : parsePoints(f.markScheme);
  if (!mcq && points.length > 0 && points.length < maxMarks) {
    return {
      error: `Max marks is ${maxMarks} but there are only ${points.length} mark scheme points. Students could never reach full marks. Add more points or lower the max marks.`,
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
      stem: f.stem.trim(),
      stem_image_urls: f.stemImages,
      options,
      correct_option: mcq ? f.correct : null,
      mark_scheme: mcq ? null : text(f.markScheme), // plain-text copy, for older screens
      mark_scheme_points: points,
      mark_scheme_image_urls: mcq ? [] : f.markSchemeImages,
      examiner_notes: text(f.examinerNotes),
      hint: text(f.hint),
      video_url: text(f.videoUrl),
      max_marks: maxMarks,
      is_free: f.isFree,
      is_published: f.isPublished,
    },
  };
}

// The form after "Save & Add Next": the question-specific parts are cleared, but the board, paper,
// chapter, year and session stay put, and the question number goes up by one.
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
    // marks differ from question to question, so a written question starts blank
    maxMarks: f.format === "mcq" ? "1" : "",
  };
}
