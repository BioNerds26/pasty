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
  Lock,
  X,
} from "lucide-react";

import { pointsOf } from "../lib/markScheme";
import { useMediaQuery } from "../lib/useMediaQuery";
import { formatTime, normalizeOptions, paperShort, sessionLabel } from "../lib/practice";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";
import AiGraderBox from "./AiGraderBox";
import AssistantHelp from "./AssistantHelp";
import Collapse from "./Collapse";
import KeywordText from "./KeywordText";
import ReportModal from "./ReportModal";
import VideoPanel from "./VideoPanel";

// Light, airy option cards: a thin border, and only a soft tint when chosen
const OPTION_STYLES = {
  idle: "border-border/60 bg-card hover:border-foreground/25",
  chosen: "border-primary bg-primary/5",
  correct: "border-emerald-500 bg-emerald-500/5",
  wrong: "border-red-500 bg-red-500/5",
  dim: "border-border/60 bg-card opacity-60",
};

const BADGE_STYLES = {
  idle: "bg-muted text-muted-foreground",
  chosen: "bg-primary/15 text-primary",
  correct: "bg-emerald-500 text-white",
  wrong: "bg-red-500 text-white",
  dim: "bg-muted text-muted-foreground",
};

// Small icon-only button with a tooltip (shows on hover and on keyboard focus)
function IconButton({ icon: Icon, label, active, ...props }) {
  return (
    <span className="group relative">
      <button
        type="button"
        aria-label={label}
        {...props}
        className={cx(
          "inline-flex size-9 items-center justify-center rounded-lg transition",
          active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )}
      >
        <Icon className="size-[18px]" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute right-0 top-full z-20 mt-1.5 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}

// "Watch Video Explanation" button. Locked until the student has answered.
function VideoButton({ unlocked, open, onClick, className }) {
  if (!unlocked) {
    return (
      <div
        className={cx(
          "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border/60 bg-muted/40 px-4 text-sm font-medium text-muted-foreground",
          className
        )}
      >
        <Lock className="size-4" /> Video unlocks after you answer
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={cx(
        "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border text-sm font-medium transition",
        open
          ? "border-primary bg-primary/5 text-primary"
          : "border-border/60 bg-transparent hover:bg-muted",
        className
      )}
    >
      {open ? <X className="size-5" /> : <CirclePlay className="size-5 text-primary" />}
      {open ? "Close video" : "Watch Video Explanation"}
    </button>
  );
}

/*
  mode:
    "tutor"  instant feedback; mark scheme and video unlock after answering
    "exam"   answers, mark scheme, hint and video are hidden while solving
    "review" the paper was submitted; everything is shown
  draft: this question's answer so far, kept by the session so it survives moving between questions
  onDraft(patch): updates the draft
  guest: a visitor without an account (free practice at /try). Nothing is saved to the database from here
         (the page keeps the answers on the device), and Bookmark and Report are hidden because they need an account.
  onAnswered(id, result, selected): for a multiple-choice answer, "selected" is the option the student tapped
*/
export default function QuestionCard({
  question,
  userId,
  bookmarked,
  onToggleBookmark,
  onAnswered,
  onNext,
  isLast = false,
  mode = "tutor",
  draft = {},
  onDraft,
  onWide, // tells the session when the side video is open, so the page can use the full width
  guest = false,
}) {
  const isMcq = question.format === "mcq";
  const options = normalizeOptions(question.options);
  const exam = mode === "exam";
  const review = mode === "review";
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const selected = draft.selected ?? null; // MCQ: chosen option key
  const answerText = draft.text ?? ""; // written
  const selfMarks = draft.selfMarks ?? null; // written: marks the student gave
  const revealed = review || Boolean(draft.revealed); // written: mark scheme visible

  // Mark scheme checklist: each point is a tick box worth one mark, up to max_marks
  const points = pointsOf(question);
  const checklist = points.length > 0;
  const ticked = draft.ticked ?? []; // indexes of the points the student ticked
  const cap = question.max_marks;
  const tickedScore = Math.min(ticked.length, cap);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [hintOpen, setHintOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  // Has the student answered? That unlocks the video and the explanation.
  const answered = review || (isMcq ? selected !== null : revealed);
  const canWatch = !exam && answered;
  const showVideo = videoOpen && canWatch;
  const submitted = review || (isMcq ? selected !== null : selfMarks !== null);

  // per-question clock (tutor mode only)
  const startedAt = useRef(draft.startedAt ?? Date.now());
  useEffect(() => {
    if (!draft.startedAt) onDraft({ startedAt: startedAt.current });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [elapsed, setElapsed] = useState(() => Math.round((Date.now() - startedAt.current) / 1000));
  const stopClock = mode !== "tutor" || submitted;
  useEffect(() => {
    if (stopClock) return;
    const t = setInterval(
      () => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)),
      1000
    );
    return () => clearInterval(t);
  }, [stopClock]);

  // If the hint/video is used after the answer was saved, update the saved row
  async function patchAnswer(fields) {
    if (!draft.answerId) return;
    await supabase.from("user_answers").update(fields).eq("id", draft.answerId);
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
        hints_used: draft.hints ? 1 : 0,
        video_watched: Boolean(draft.videoWatched),
        ...fields,
      })
      .select("id")
      .single();
    setSaving(false);
    if (error) {
      setSaveError("Your answer couldn't be saved. Check your connection.");
      return false;
    }
    onDraft({ answerId: data.id });
    return true;
  }

  async function chooseOption(key) {
    // Exam: just remember the choice (tap again to clear). Nothing is revealed or saved yet.
    if (exam) {
      onDraft({ selected: selected === key ? null : key });
      return;
    }
    if (review || selected) return;
    onDraft({ selected: key });
    const isCorrect = key === question.correct_option;
    onAnswered(question.id, isCorrect ? "correct" : "wrong", key);
    if (guest) return; // guests are not saved to the database
    await saveAnswer({
      selected_option: key,
      is_correct: isCorrect,
      marks_awarded: isCorrect ? question.max_marks : 0,
      marking_status: "auto_marked",
    });
  }

  async function submitSelfMark(marks) {
    if (selfMarks !== null) return;
    onDraft({ selfMarks: marks });
    const full = marks >= question.max_marks;
    onAnswered(question.id, full ? "correct" : marks > 0 ? "partial" : "wrong");
    await saveAnswer({
      answer_text: answerText.trim() || null,
      is_correct: full,
      marks_awarded: marks,
      marking_status: "self_marked",
    });
  }

  function togglePoint(i) {
    if (selfMarks !== null) return;
    const has = ticked.includes(i);
    if (!has && ticked.length >= cap) return; // the max marks cap
    onDraft({ ticked: has ? ticked.filter((x) => x !== i) : [...ticked, i] });
  }

  // Save the ticked marks, then move on to the next question
  async function confirmScore() {
    if (selfMarks !== null || saving) return;
    const marks = tickedScore;
    const saved = await saveAnswer({
      answer_text: answerText.trim() || null,
      is_correct: marks >= cap,
      marks_awarded: marks,
      marking_status: "self_marked",
    });
    if (!saved) return; // the error message is showing; the student can try again
    onDraft({ selfMarks: marks });
    onAnswered(question.id, marks >= cap ? "correct" : marks > 0 ? "partial" : "wrong");
    onNext?.();
  }

  function toggleHint() {
    setHintOpen((open) => !open);
    if (!draft.hints) {
      onDraft({ hints: true });
      patchAnswer({ hints_used: 1 });
    }
  }

  function toggleVideo() {
    if (!canWatch) return;
    setVideoOpen((open) => !open);
    if (!draft.videoWatched) {
      onDraft({ videoWatched: true });
      patchAnswer({ video_watched: true });
    }
  }

  function optionState(key) {
    if (exam) return selected === key ? "chosen" : "idle";
    if (!selected && !review) return "idle";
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
  const closeVideo = () => setVideoOpen(false);

  // With the side video open the page is wide; otherwise the question reads in a narrow column
  const wide = isDesktop && showVideo;
  useEffect(() => {
    onWide?.(wide);
    return () => onWide?.(false);
  }, [wide, onWide]);

  return (
    <div className={cx("grid gap-6", wide ? "lg:grid-cols-[minmax(0,1fr)_480px]" : "mx-auto max-w-3xl")}>
      {/* ---------- Question + answer ---------- */}
      <div className="min-w-0 space-y-6">
      <section className="rounded-2xl border border-border/60 bg-card p-6 shadow-none sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs font-medium">
            <span className="rounded-full bg-muted px-2.5 py-1 text-foreground">{paperShort(question.paper)}</span>
            {sourceLabel && (
              <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">{sourceLabel}</span>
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
            {mode === "tutor" && (
              <span className="inline-flex items-center gap-1.5 px-1 text-muted-foreground">
                <Clock className="size-3.5" />
                {formatTime(elapsed)}
              </span>
            )}
          </div>


        </div>


        {question.stem?.trim() && (
          <p className="mt-6 whitespace-pre-wrap text-base leading-relaxed sm:text-lg">
            {question.stem}
          </p>
        )}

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
{/* Quiet actions, right above the video button */}
        <div className="mt-5 flex items-center justify-end gap-0.5">
          {!guest && (
            <IconButton
              icon={bookmarked ? BookmarkCheck : Bookmark}
              label={bookmarked ? "Remove bookmark" : "Bookmark"}
              active={bookmarked}
              aria-pressed={bookmarked}
              onClick={() => onToggleBookmark(question.id)}
            />
          )}
          {mode === "tutor" && (
            <IconButton icon={Lightbulb} label="Hint" active={hintOpen} aria-pressed={hintOpen} onClick={toggleHint} />
          )}
          {!guest && <IconButton icon={Flag} label="Report a problem" onClick={() => setReportOpen(true)} />}
        </div>

        {mode === "tutor" && hintOpen && (
          <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
            <p className="mb-1 flex items-center gap-1.5 font-semibold">
              <Lightbulb className="size-4" /> Hint
            </p>
            {question.hint || "There's no hint for this question."}
          </div>
        )}
        {/* The video button sits under the question and diagram. On a phone the video opens right here;
            on a wide screen it opens in a panel beside the question. */}
        <div className="mt-6 space-y-3">
          {!exam && (
            <>
              <VideoButton unlocked={canWatch} open={showVideo} onClick={toggleVideo} />
              {!isDesktop && (
                <Collapse open={showVideo}>
                  <div className="pt-3">
                    <VideoPanel videoUrl={question.video_url} onClose={closeVideo} />
                  </div>
                </Collapse>
              )}
            </>
          )}
          {/* Always visible, after Hint, Mark Scheme and Video */}
          <AssistantHelp question={question} />
        </div>

        {isMcq ? (
          <>
            <div className="mt-8 space-y-3" role="radiogroup" aria-label="Answer options">
              {options.map(({ key, text }) => {
                const state = optionState(key);
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected === key}
                    disabled={review || (!exam && Boolean(selected))}
                    onClick={() => chooseOption(key)}
                    className={cx(
                      "flex w-full items-center gap-3 rounded-xl border p-4 text-left text-sm transition disabled:cursor-default sm:text-base",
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
                    <span className="flex-1">{text || `Option ${key}`}</span>
                    {state === "correct" && <CircleCheck className="size-5 shrink-0" />}
                    {state === "wrong" && <CircleX className="size-5 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {!exam && (selected || review) && (
              <div
                role="status"
                className={cx(
                  "mt-4 rounded-xl border p-4 text-sm",
                  !selected
                    ? "border-border bg-muted/50 text-foreground"
                    : mcqCorrect
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
                )}
              >
                {!selected ? (
                  <strong>You didn't answer this one. The correct answer is {question.correct_option}.</strong>
                ) : mcqCorrect ? (
                  <strong>Correct! +{question.max_marks} mark</strong>
                ) : (
                  <strong>Not quite. The correct answer is {question.correct_option}.</strong>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="answer" className="text-sm font-medium">
                Your answer <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <textarea
                id="answer"
                rows={8}
                value={answerText}
                onChange={(e) => onDraft({ text: e.target.value })}
                readOnly={revealed}
                placeholder={
                  review
                    ? "No answer was typed."
                    : exam
                      ? "Type your answer here or solve on paper. You will grade yourself after you submit the paper..."
                      : "Type your answer here or solve on paper, then reveal the Mark Scheme to grade yourself..."
                }
                className="w-full rounded-xl border border-border/60 bg-background px-4 py-3 text-sm leading-relaxed outline-none transition placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/25 read-only:opacity-80"
              />
            </div>

            <AiGraderBox question={question} mode={mode} guest={guest} answer={answerText} />

            {!exam && !revealed && (
              <button
                type="button"
                onClick={() => onDraft({ revealed: true })}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border/60 bg-transparent px-5 text-sm font-medium transition hover:bg-muted"
              >
                <Eye className="size-4 text-primary" />
                Reveal Mark Scheme
              </button>
            )}

            {!exam && revealed && (
              <>
                {checklist ? (
                  <div className="rounded-xl border border-border/60 bg-muted/40 p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold">Mark scheme</h3>
                      <p className="text-xs text-muted-foreground">
                        Tick each point you made. You can award at most {cap} {cap === 1 ? "mark" : "marks"}.
                      </p>
                    </div>
                    <ul className="mt-3 space-y-2">
                      {points.map((point, i) => {
                        const checked = ticked.includes(i);
                        const locked = selfMarks !== null;
                        const capped = !checked && ticked.length >= cap;
                        return (
                          <li key={i}>
                            <label
                              className={cx(
                                "flex items-start gap-3 rounded-xl border p-3 text-sm leading-relaxed transition",
                                checked
                                  ? "border-primary bg-primary/5"
                                  : "border-border/60 bg-background",
                                locked || capped
                                  ? "cursor-default"
                                  : "cursor-pointer hover:border-foreground/25",
                                capped && "opacity-50"
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={locked || capped}
                                onChange={() => togglePoint(i)}
                                className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
                              />
                              <span className="min-w-0 flex-1">
                                <KeywordText text={point} />
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : (
                  <div className="rounded-xl border border-border/60 bg-muted/40 p-5">
                    <h3 className="text-sm font-semibold">Mark scheme</h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">
                      <KeywordText
                        text={
                          question.mark_scheme ||
                          (question.mark_scheme_image_urls?.length ? "" : "No mark scheme has been added yet.")
                        }
                      />
                    </p>
                  </div>
                )}

                {question.mark_scheme_image_urls?.length > 0 && (
                  <div className="space-y-3">
                    {question.mark_scheme_image_urls.map((url) => (
                      <img
                        key={url}
                        src={url}
                        alt="Mark scheme"
                        loading="lazy"
                        className="max-h-96 rounded-lg border border-border bg-white object-contain"
                      />
                    ))}
                  </div>
                )}

                {checklist ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span
                      className={cx(
                        "inline-flex items-center rounded-full border px-4 py-2 text-sm font-semibold",
                        tickedScore >= cap
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-border/60 bg-card"
                      )}
                      aria-live="polite"
                    >
                      Your Score: {selfMarks ?? tickedScore} / {cap} {cap === 1 ? "mark" : "marks"}
                    </span>
                    {selfMarks === null ? (
                      <button
                        type="button"
                        onClick={confirmScore}
                        disabled={saving}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
                      >
                        {saving && <LoaderCircle className="size-4 animate-spin" />}
                        {isLast ? (mode === "tutor" ? "Confirm Score & Finish" : "Confirm Score") : "Confirm Score & Next"}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                        <CircleCheck className="size-4" /> Score confirmed
                      </span>
                    )}
                  </div>
                ) : (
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
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border/60 bg-background hover:border-foreground/25 disabled:opacity-50"
                          )}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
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

        {exam && (
          <p className="mt-8 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            Answers, mark schemes and video explanations unlock after you submit the paper.
          </p>
        )}
      </section>

      {!exam && submitted && question.examiner_notes && (
        <div className="rounded-2xl border border-border/60 bg-card p-6 text-sm shadow-none">
          <h3 className="font-semibold">Explanation</h3>
          <p className="mt-2 leading-relaxed text-muted-foreground">{question.examiner_notes}</p>
        </div>
      )}
      </div>

      {/* ---------- Side video (wide screens) ---------- */}
      {wide && (
        <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <VideoPanel videoUrl={question.video_url} onClose={closeVideo} />
        </aside>
      )}

      {!guest && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          questionId={question.id}
          userId={userId}
        />
      )}
    </div>
  );
}
