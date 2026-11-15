import { parsePoints, pointsOf } from "./markScheme";
import { configFor } from "./practice";
import { supabase } from "./supabase";

export const BUCKET = "question-images";
export const MAX_IMAGE_MB = 5;
const IMAGE_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };

/* ------------------------------ images ------------------------------ */

// Uploads one picture to the public bucket and returns its public URL.
export async function uploadQuestionImage(file, board) {
  const ext = IMAGE_TYPES[file.type];
  if (!ext) throw new Error(`${file.name}: use a PNG, JPG, WEBP or GIF picture.`);
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
    throw new Error(`${file.name} is bigger than ${MAX_IMAGE_MB} MB. Make it smaller and try again.`);
  }
  const path = `${board}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error(`${file.name}: ${error.message}`);
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/* ------------------------------ the form ------------------------------ */

// Cambridge papers have a fixed type. Edexcel papers can be either, so the admin picks.
export const fixedFormat = (paper) =>
  paper === "paper_2" ? "mcq" : paper === "paper_4" || paper === "paper_6" ? "written" : null;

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
  if (!f.stem.trim()) return { error: "Type the question text." };

  let options = null;
  if (mcq) {
    options = ["A", "B", "C", "D"].map((key) => ({ key, text: f.options[key].trim() }));
    if (options.some((o) => !o.text)) return { error: "Fill in all four options A, B, C and D." };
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
