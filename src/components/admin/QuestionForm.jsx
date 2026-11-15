import { useEffect, useRef, useState } from "react";
import { CircleCheck, LoaderCircle } from "lucide-react";

import { Field, FormError, inputClass } from "../AuthLayout";
import Card from "../Card";
import ImageUploader from "./ImageUploader";
import { buildPayload, emptyForm, fixedFormat, formFromQuestion } from "../../lib/admin";
import { parsePoints } from "../../lib/markScheme";
import { BOARDS, configFor, getYouTubeId } from "../../lib/practice";
import { supabase } from "../../lib/supabase";
import { cx } from "../../lib/utils";

const textareaClass =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/25";

function VideoPreview({ url }) {
  const [broken, setBroken] = useState(false);
  const id = getYouTubeId(url);
  useEffect(() => setBroken(false), [id]);

  if (!url.trim()) return null;
  if (!id) {
    return <p className="text-xs text-destructive">That doesn't look like a YouTube link or video ID.</p>;
  }
  return (
    <div className="flex items-center gap-3">
      {broken ? (
        <p className="text-xs text-destructive">
          No thumbnail found. The video may be private or deleted. Open it on YouTube to check.
        </p>
      ) : (
        <>
          <img
            src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
            alt="Video thumbnail"
            onError={() => setBroken(true)}
            className="h-20 w-36 rounded-lg border border-border object-cover"
          />
          <p className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
            <CircleCheck className="size-4" /> Video found
          </p>
        </>
      )}
    </div>
  );
}

function Check({ checked, onChange, children }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-[var(--primary)]"
      />
      {children}
    </label>
  );
}

// Add a new question, or edit an existing one (when `editing` is set).
export default function QuestionForm({ editing, onSaved, onCancel }) {
  const [form, setForm] = useState(() => emptyForm());
  const [topics, setTopics] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const top = useRef(null);

  const config = configFor(form.board);
  const mcq = form.format === "mcq";
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  // Start editing: copy the saved question into the form
  useEffect(() => {
    if (!editing) return;
    setForm(formFromQuestion(editing));
    setError("");
    setNotice("");
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [editing]);

  // The chapter list always matches the chosen board's syllabus
  useEffect(() => {
    let cancelled = false;
    setTopics([]);
    supabase
      .from("topics")
      .select("id, chapter_number, title")
      .eq("board", form.board)
      .is("parent_id", null)
      .order("chapter_number")
      .then(({ data }) => !cancelled && setTopics(data ?? []));
    return () => {
      cancelled = true;
    };
  }, [form.board]);

  function changeBoard(board) {
    // paper, chapter and variant belong to a board, so they restart
    setForm((f) => ({ ...emptyForm(board), year: f.year, session: configFor(board).sessions.some((s) => s.value === f.session) ? f.session : "may_jun" }));
  }

  function changePaper(paper) {
    setForm((f) => ({ ...f, paper, format: fixedFormat(paper) ?? f.format }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    const { error: problem, payload } = buildPayload(form);
    if (problem) return setError(problem);

    setSaving(true);
    const { error: dbError } = editing
      ? await supabase.from("questions").update(payload).eq("id", editing.id)
      : await supabase.from("questions").insert(payload);
    setSaving(false);

    if (dbError) return setError(dbError.message);

    if (editing) {
      setForm(emptyForm());
      setNotice("Changes saved.");
      onSaved();
      return;
    }
    // Added. Keep board, paper, chapter and year so the next question is quick to enter.
    setNotice("Question added. You can enter the next one.");
    setForm((f) => ({
      ...emptyForm(f.board),
      paper: f.paper,
      format: f.format,
      topicId: f.topicId,
      year: f.year,
      session: f.session,
      variant: f.variant,
      isFree: f.isFree,
      isPublished: f.isPublished,
      questionNumber: f.questionNumber && /^\d+$/.test(f.questionNumber) ? String(Number(f.questionNumber) + 1) : "",
    }));
    onSaved();
  }

  return (
    <Card className="p-5 sm:p-6">
      <div ref={top} className="scroll-mt-24" />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {editing ? "Edit question" : "Add a question"}
        </h2>
        {editing && (
          <button
            type="button"
            onClick={() => {
              setForm(emptyForm());
              setError("");
              setNotice("");
              onCancel();
            }}
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Cancel editing
          </button>
        )}
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        {/* Where the question belongs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Exam board" id="q-board">
            <select id="q-board" value={form.board} onChange={(e) => changeBoard(e.target.value)} className={inputClass}>
              {BOARDS.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Paper" id="q-paper">
            <select id="q-paper" value={form.paper} onChange={(e) => changePaper(e.target.value)} className={inputClass}>
              {config.papers.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.short}
                  {fixedFormat(p.value) ? ` · ${p.name}` : ""}
                </option>
              ))}
            </select>
          </Field>

          {fixedFormat(form.paper) ? (
            <Field label="Question type" id="q-type">
              <input id="q-type" value={mcq ? "Multiple choice" : "Written"} disabled className={cx(inputClass, "opacity-70")} />
            </Field>
          ) : (
            <Field label="Question type" id="q-type" hint="Edexcel papers can hold either type.">
              <select id="q-type" value={form.format} onChange={(e) => set("format", e.target.value)} className={inputClass}>
                <option value="mcq">Multiple choice</option>
                <option value="written">Written</option>
              </select>
            </Field>
          )}

          <div className="sm:col-span-2 lg:col-span-3">
            <Field label="Chapter" id="q-topic">
              <select id="q-topic" value={form.topicId} onChange={(e) => set("topicId", e.target.value)} className={inputClass}>
                <option value="" disabled>
                  {topics.length ? "Choose a chapter" : "Loading chapters…"}
                </option>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.chapter_number}. {t.title}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        {/* Past paper source */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Year" id="q-year" hint="Blank if not from a past paper">
            <input
              id="q-year"
              type="number"
              inputMode="numeric"
              value={form.year}
              onChange={(e) => set("year", e.target.value)}
              placeholder="2024"
              className={inputClass}
            />
          </Field>
          <Field label="Session" id="q-session">
            <select
              id="q-session"
              value={form.session}
              onChange={(e) => set("session", e.target.value)}
              disabled={!form.year}
              className={cx(inputClass, !form.year && "opacity-60")}
            >
              {config.sessions.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          {config.hasVariants && (
            <Field label="Variant" id="q-variant">
              <select
                id="q-variant"
                value={form.variant}
                onChange={(e) => set("variant", e.target.value)}
                disabled={!form.year}
                className={cx(inputClass, !form.year && "opacity-60")}
              >
                <option value="">None</option>
                <option value="1">Variant 1</option>
                <option value="2">Variant 2</option>
                <option value="3">Variant 3</option>
              </select>
            </Field>
          )}
          <Field label="Question no." id="q-number">
            <input
              id="q-number"
              type="number"
              inputMode="numeric"
              value={form.questionNumber}
              onChange={(e) => set("questionNumber", e.target.value)}
              placeholder="1"
              className={inputClass}
            />
          </Field>
          <Field label="Part" id="q-sub" hint="Optional, e.g. (a)">
            <input id="q-sub" value={form.subLabel} onChange={(e) => set("subLabel", e.target.value)} placeholder="(a)" className={inputClass} />
          </Field>
        </div>

        {/* The question */}
        <div className="space-y-4">
          <Field label="Question text" id="q-stem">
            <textarea
              id="q-stem"
              rows={5}
              value={form.stem}
              onChange={(e) => set("stem", e.target.value)}
              placeholder="Type the question exactly as printed"
              className={textareaClass}
            />
          </Field>
          <ImageUploader
            label="Diagram or picture (optional)"
            urls={form.stemImages}
            onChange={(urls) => set("stemImages", urls)}
            board={form.board}
          />
        </div>

        {/* The answer */}
        {mcq ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {["A", "B", "C", "D"].map((key) => (
                <Field key={key} label={`Option ${key}`} id={`q-opt-${key}`}>
                  <input
                    id={`q-opt-${key}`}
                    value={form.options[key]}
                    onChange={(e) => set("options", { ...form.options, [key]: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              ))}
            </div>
            <Field label="Correct answer" id="q-correct">
              <div role="radiogroup" aria-label="Correct answer" className="flex gap-2">
                {["A", "B", "C", "D"].map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={form.correct === key}
                    onClick={() => set("correct", key)}
                    className={cx(
                      "size-11 rounded-xl border text-sm font-semibold transition",
                      form.correct === key
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-border bg-background text-muted-foreground hover:border-primary/60"
                    )}
                  >
                    {key}
                  </button>
                ))}
              </div>
            </Field>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="max-w-40">
              <Field label="Max marks" id="q-marks" hint="e.g. 3, 4 or 6">
                <input
                  id="q-marks"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={30}
                  value={form.maxMarks}
                  onChange={(e) => set("maxMarks", e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field
              label="Mark Scheme Points (one point per line)"
              id="q-ms"
              hint="Each line becomes a tick box worth 1 mark. Wrap key words in **double stars** or [square brackets] to highlight them for students."
            >
              <textarea
                id="q-ms"
                rows={7}
                value={form.markScheme}
                onChange={(e) => set("markScheme", e.target.value)}
                placeholder={
                  "Fewer trees means less **photosynthesis**\nTrees that are burned release carbon dioxide ([combustion])\nDecomposers **respire** and release carbon dioxide"
                }
                className={textareaClass}
              />
            </Field>
            <p className="text-xs text-muted-foreground">
              {parsePoints(form.markScheme).length} {parsePoints(form.markScheme).length === 1 ? "point" : "points"}
              {" · students can award up to "}
              {Number(form.maxMarks) || 0} {Number(form.maxMarks) === 1 ? "mark" : "marks"}
              {parsePoints(form.markScheme).length === 0 &&
                ". With no points, students get the older plain scoring buttons."}
            </p>
            <ImageUploader
              label="Mark scheme picture (optional)"
              urls={form.markSchemeImages}
              onChange={(urls) => set("markSchemeImages", urls)}
              board={form.board}
            />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={mcq ? "Explanation (shown after answering)" : "Examiner notes (optional)"}
            id="q-notes"
          >
            <textarea id="q-notes" rows={3} value={form.examinerNotes} onChange={(e) => set("examinerNotes", e.target.value)} className={textareaClass} />
          </Field>
          <Field label="Hint (optional)" id="q-hint">
            <textarea id="q-hint" rows={3} value={form.hint} onChange={(e) => set("hint", e.target.value)} className={textareaClass} />
          </Field>
        </div>

        <div className="space-y-2">
          <Field label="YouTube video explanation" id="q-video" hint="Paste a YouTube link. A thumbnail appears if it works.">
            <input
              id="q-video"
              type="url"
              value={form.videoUrl}
              onChange={(e) => set("videoUrl", e.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
              className={inputClass}
            />
          </Field>
          <VideoPreview url={form.videoUrl} />
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Check checked={form.isPublished} onChange={(v) => set("isPublished", v)}>
            Published (students can see it)
          </Check>
          <Check checked={form.isFree} onChange={(v) => set("isFree", v)}>
            Free for everyone (even outside Chapter 1)
          </Check>
        </div>

        <FormError message={error} />
        {notice && (
          <p className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
            <CircleCheck className="size-4" /> {notice}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-60"
        >
          {saving && <LoaderCircle className="size-4 animate-spin" />}
          {editing ? "Save changes" : "Add question"}
        </button>
      </form>
    </Card>
  );
}
