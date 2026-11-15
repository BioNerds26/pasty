import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  CircleCheck,
  CirclePlay,
  CircleX,
  Clock,
  Eye,
  Flag,
  Lightbulb,
  LoaderCircle,
} from "lucide-react";

import { formatTime, normalizeOptions, paperShort, sessionLabel } from "../lib/practice";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";
import ReportModal from "./ReportModal";
import VideoModal from "./VideoModal";

const OPTION_STYLES = {
  idle: "border-border bg-background hover:border-primary hover:bg-accent",
  correct:
    "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  wrong: "border-red-500 bg-red-500/10 text-red-700 dark:text-red-300",
  dim: "border-border bg-background opacity-60",
};

const BADGE_STYLES = {
  idle: "bg-muted text-muted-foreground",
  correct: "bg-emerald-500 text-white",
  wrong: "bg-red-500 text-white",
  dim: "bg-muted text-muted-foreground",
};

function ToolButton({ icon: Icon, active, children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        "inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition",
        active
          ? "border-primary bg-accent text-accent-foreground"
          : "border-border bg-background hover:bg-muted"
      )}
    >
      <Icon className="size-4" />
      {children}
    </button>
  );
}

export default function QuestionCard({
  question,
  userId,
  bookmarked,
  onToggleBookmark,
  onAnswered,
}) {
  const isMcq = question.format === "mcq";
  const options = normalizeOptions(question.options);

  // answer state
  const [selected, setSelected] = useState(null); // MCQ: chosen option key
  const [answerText, setAnswerText] = useState(""); // written
  const [revealed, setRevealed] = useState(false); // written: mark scheme visible
  const [selfMarks, setSelfMarks] = useState(null); // written: marks the student gave
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  // tools
  const [hintOpen, setHintOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const hintsUsed = useRef(0);
  const videoWatched = useRef(false);

  // timer
  const startedAt = useRef(Date.now());
  const answerId = useRef(null);
  const submitted = isMcq ? selected !== null : selfMarks !== null;
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (submitted) return;
    const t = setInterval(
      () => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)),
      1000
    );
    return () => clearInterval(t);
  }, [submitted]);

  // If the hint/video is used after the answer was saved, update the saved row
  async function patchAnswer(fields) {
    if (!answerId.current) return;
    await supabase.from("user_answers").update(fields).eq("id", answerId.current);
  }

  async function saveAnswer(fields) {
    setSaving(true);
    setSaveError("");
    const { data, error } = await supabase
      .from("user_answers")
      .insert({
        user_id: userId,
        question_id: question.id,
        time_spent_seconds: Math.round((Date.now() - startedAt.current) / 1000),
        hints_used: hintsUsed.current,
        video_watched: videoWatched.current,
        ...fields,
      })
      .select("id")
      .single();
    setSaving(false);
    if (error) {
      setSaveError("Your answer couldn't be saved. Check your connection.");
      return;
    }
    answerId.current = data.id;
  }

  async function chooseOption(key) {
    if (selected) return;
    setSelected(key);
    const isCorrect = key === question.correct_option;
    onAnswered(question.id, isCorrect ? "correct" : "wrong");
    await saveAnswer({
      selected_option: key,
      is_correct: isCorrect,
      marks_awarded: isCorrect ? question.max_marks : 0,
      marking_status: "auto_marked",
    });
  }

  async function submitSelfMark(marks) {
    if (selfMarks !== null) return;
    setSelfMarks(marks);
    const full = marks >= question.max_marks;
    onAnswered(question.id, full ? "correct" : marks > 0 ? "partial" : "wrong");
    await saveAnswer({
      answer_text: answerText.trim() || null,
      is_correct: full,
      marks_awarded: marks,
      marking_status: "self_marked",
    });
  }

  function openHint() {
    setHintOpen((open) => !open);
    if (hintsUsed.current === 0) {
      hintsUsed.current = 1;
      patchAnswer({ hints_used: 1 });
    }
  }

  function openVideo() {
    setVideoOpen(true);
    if (!videoWatched.current) {
      videoWatched.current = true;
      patchAnswer({ video_watched: true });
    }
  }

  function optionState(key) {
    if (!selected) return "idle";
    if (key === question.correct_option) return "correct";
    if (key === selected) return "wrong";
    return "dim";
  }

  const sourceLabel = question.year
    ? `${question.session ? sessionLabel(question.session) + " " : ""}${question.year}${
        question.variant ? ` · V${question.variant}` : ""
      }`
    : null;

  const mcqCorrect = selected && selected === question.correct_option;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* ---------- Left: question + answer ---------- */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="rounded-full bg-accent px-2.5 py-1 text-accent-foreground">
            {paperShort(question.paper)}
          </span>
          {sourceLabel && (
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {sourceLabel}
            </span>
          )}
          {question.question_number && (
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              Q{question.question_number}
              {question.sub_label || ""}
            </span>
          )}
          <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
            {question.max_marks} {question.max_marks === 1 ? "mark" : "marks"}
          </span>
          <span className="ml-auto inline-flex items-center gap-1.5 text-muted-foreground">
            <Clock className="size-3.5" />
            {formatTime(elapsed)}
          </span>
        </div>

        <p className="mt-5 whitespace-pre-wrap text-base leading-relaxed sm:text-lg">
          {question.stem}
        </p>

        {question.stem_image_urls?.length > 0 && (
          <div className="mt-4 space-y-3">
            {question.stem_image_urls.map((url) => (
              <img
                key={url}
                src={url}
                alt="Diagram for this question"
                loading="lazy"
                className="max-h-96 rounded-xl border border-border bg-white object-contain"
              />
            ))}
          </div>
        )}

        {isMcq ? (
          <>
            <div className="mt-6 space-y-3" role="radiogroup" aria-label="Answer options">
              {options.map(({ key, text }) => {
                const state = optionState(key);
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected === key}
                    disabled={Boolean(selected)}
                    onClick={() => chooseOption(key)}
                    className={cx(
                      "flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition disabled:cursor-default sm:text-base",
                      OPTION_STYLES[state]
                    )}
                  >
                    <span
                      className={cx(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold",
                        BADGE_STYLES[state]
                      )}
                    >
                      {key}
                    </span>
                    <span className="flex-1">{text}</span>
                    {state === "correct" && <CircleCheck className="size-5 shrink-0" />}
                    {state === "wrong" && <CircleX className="size-5 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {selected && (
              <div
                role="status"
                className={cx(
                  "mt-4 rounded-xl border p-4 text-sm",
                  mcqCorrect
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
                )}
              >
                {mcqCorrect ? (
                  <strong>Correct! +{question.max_marks} mark</strong>
                ) : (
                  <strong>
                    Not quite. The correct answer is {question.correct_option}.
                  </strong>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="answer" className="text-sm font-medium">
                Your answer
              </label>
              <textarea
                id="answer"
                rows={8}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                readOnly={revealed}
                placeholder="Type your answer here, or write it on paper and just check the mark scheme."
                className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm leading-relaxed outline-none transition placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/25 read-only:opacity-80"
              />
            </div>

            {!revealed ? (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
              >
                <Eye className="size-4" />
                Check mark scheme
              </button>
            ) : (
              <>
                <div className="rounded-xl border border-border bg-muted/50 p-4">
                  <h3 className="text-sm font-semibold">Mark scheme</h3>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">
                    {question.mark_scheme ||
                      (question.mark_scheme_image_urls?.length ? "" : "No mark scheme has been added yet.")}
                  </p>
                  {question.mark_scheme_image_urls?.map((url) => (
                    <img
                      key={url}
                      src={url}
                      alt="Mark scheme"
                      loading="lazy"
                      className="mt-3 max-h-96 rounded-lg border border-border bg-white object-contain"
                    />
                  ))}
                </div>

                <div>
                  <p className="text-sm font-medium">
                    {selfMarks === null
                      ? "How many marks would you give yourself?"
                      : `You gave yourself ${selfMarks} / ${question.max_marks}`}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {Array.from({ length: question.max_marks + 1 }, (_, m) => (
                      <button
                        key={m}
                        type="button"
                        disabled={selfMarks !== null}
                        onClick={() => submitSelfMark(m)}
                        className={cx(
                          "size-10 rounded-xl border text-sm font-semibold transition disabled:cursor-default",
                          selfMarks === m
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background hover:border-primary hover:bg-accent disabled:opacity-50"
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {saving && (
          <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
            <LoaderCircle className="size-3.5 animate-spin" /> Saving…
          </p>
        )}
        {saveError && <p className="mt-4 text-xs text-destructive">{saveError}</p>}
      </section>

      {/* ---------- Right: resources ---------- */}
      <aside className="space-y-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Resources
          </h2>

          <button
            type="button"
            onClick={openVideo}
            className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
          >
            <CirclePlay className="size-5" />
            Video explanation
          </button>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <ToolButton
              icon={bookmarked ? BookmarkCheck : Bookmark}
              active={bookmarked}
              onClick={() => onToggleBookmark(question.id)}
              aria-pressed={bookmarked}
              aria-label={bookmarked ? "Remove bookmark" : "Bookmark question"}
            >
              <span>{bookmarked ? "Saved" : "Save"}</span>
            </ToolButton>
            <ToolButton icon={Lightbulb} active={hintOpen} onClick={openHint} aria-label="Hint">
              <span>Hint</span>
            </ToolButton>
            <ToolButton
              icon={Flag}
              onClick={() => setReportOpen(true)}
              aria-label="Report question"
            >
              <span>Report</span>
            </ToolButton>
          </div>

          {hintOpen && (
            <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-800 dark:text-amber-200">
              <p className="mb-1 flex items-center gap-1.5 font-semibold">
                <Lightbulb className="size-4" /> Hint
              </p>
              {question.hint || "There's no hint for this question."}
            </div>
          )}
        </div>

        {submitted && question.examiner_notes && (
          <div className="rounded-2xl border border-border bg-card p-4 text-sm shadow-sm">
            <h3 className="font-semibold">Explanation</h3>
            <p className="mt-2 leading-relaxed text-muted-foreground">
              {question.examiner_notes}
            </p>
          </div>
        )}
      </aside>

      <VideoModal
        open={videoOpen}
        onClose={() => setVideoOpen(false)}
        videoUrl={question.video_url}
      />
      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        questionId={question.id}
        userId={userId}
      />
    </div>
  );
}
