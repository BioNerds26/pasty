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

import ComparisonPairsQuestion from "./ComparisonPairsQuestion";
import DistinctAnswersQuestion from "./DistinctAnswersQuestion";
import NumericAnswerQuestion from "./NumericAnswerQuestion";
import { gradeCompleteTable, normalizeCompleteTableOptions } from "../lib/completeTable";
import LabelDiagramQuestion from "./LabelDiagramQuestion";
import { gradeLabelDiagram } from "../lib/labelDiagram";
import { gradeComparison } from "../lib/comparisonPairs";
import { gradeDistinctAnswers } from "../lib/distinctAnswers";
import { gradeNumericAnswer } from "../lib/numericAnswer";
import { canTickPoint, markSchemePlan, scoreTickedPoints } from "../lib/markScheme";
import { useMediaQuery } from "../lib/useMediaQuery";
import { formatTime, normalizeOptions, paperShort, sessionLabel } from "../lib/practice";
import { supabase } from "../lib/supabase";
import { gradeMatching } from "../lib/matching";
import { gradeTickTable } from "../lib/tickTable";
import { cx } from "../lib/utils";
import AiGraderBox from "./AiGraderBox";
import PrerequisiteCard from "./PrerequisiteCard";
import AssistantHelp from "./AssistantHelp";
import Collapse from "./Collapse";
import CompleteTableQuestion from "./CompleteTableQuestion";
import KeywordText from "./KeywordText";
import MatchingQuestion from "./MatchingQuestion";
import BankSelectionQuestion from "./BankSelectionQuestion";
import EquationAnswer from "./EquationAnswer";
import { gradeBankSelection } from "../lib/bankSelection";
import { gradeBalance, gradeComplete, gradeEquation } from "../lib/equation";
import {
  BANK_SELECTION,
  EQUATION_BALANCE,
  EQUATION_COMPLETE,
  EQUATION_WRITE,
  resolveQuestionKind,
} from "../lib/questionKind";
import McqTableQuestion from "./McqTableQuestion";
import { InlineMediaViewer, normalizeMediaList, RichStemText } from "./QuestionMedia";
import ReportModal from "./ReportModal";
import MarkSchemeReveal from "./MarkSchemeReveal";
import TickTableQuestion from "./TickTableQuestion";
import VideoPanel from "./VideoPanel";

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

function VideoButton({ unlocked, open, onClick, className }) {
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
  onWide,
  guest = false,
  inGroup = false,
  // The row this question leans on (options.requires_row) when that row is not in the session, so a
  // stem that says "your graph" always has the question behind it. src/lib/prerequisites.js decides.
  prerequisite = null,
  sharedMedia = [],
  sharedUrlSet = null,
  onOpenGroupMedia = null,
}) {
  const isMcq = question.format === "mcq";
  const isMcqTable = question.format === "mcq_table";
  const isTickTable = question.format === "tick_table";
  const isMatching = question.format === "matching";
  const isCompleteTable = question.format === "complete_table";
  const isLabelDiagram = question.format === "label_diagram";
  const isDistinctAnswers = question.format === "distinct_answers";
  const isNumeric = question.format === "numeric";
  const isComparison = question.format === "comparison";
  const options = normalizeOptions(question.options);
  const exam = mode === "exam";
  const review = mode === "review";
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const selected = draft.selected ?? null;
  const tickTableSelected = draft.tickTableSelected ?? {};
  const tickTableSubmitted = review || Boolean(draft.tickTableSubmitted);
  const matchingPairs = draft.matchingPairs ?? [];
  const matchingSubmitted = review || Boolean(draft.matchingSubmitted);
  const completeTableAnswers = draft.completeTableAnswers ?? {};
  const completeTableSubmitted = review || Boolean(draft.completeTableSubmitted);
  // One wait for the whole table: every rejected free-text cell is asked at the same time, and the
  // table is not shown as marked until they answer or the four-second budget runs out.
  const [tableChecking, setTableChecking] = useState(false);
  const [tableSecondOpinion, setTableSecondOpinion] = useState(null);
  const labelAnswers = draft.labelAnswers ?? {};
  const labelSubmitted = review || Boolean(draft.labelSubmitted);
  const distinctAnswers = draft.distinctAnswers ?? {};
  const distinctSubmitted = review || Boolean(draft.distinctSubmitted);
  const numericAnswer = draft.numericAnswer ?? {};
  const numericSubmitted = review || Boolean(draft.numericSubmitted);
  const comparisonAnswers = draft.comparisonAnswers ?? {};
  const comparisonSubmitted = review || Boolean(draft.comparisonSubmitted);
  // The two new rule-marked kinds. `kind` is null for every row that is not one of them, and for a
  // row that claims one but does not carry what it needs, so the card falls back to its old shape.
  const kind = resolveQuestionKind(question);
  const equationAnswer = draft.equationAnswer ?? "";
  const equationSubmitted = review || Boolean(draft.equationSubmitted);

  const answerText = draft.text ?? "";
  const selfMarks = draft.selfMarks ?? null;
  const revealed = review || Boolean(draft.revealed);

  const scheme = markSchemePlan(question);
  const points = scheme.points;
  const checklist = points.length > 0;
  const ticked = draft.ticked ?? [];
  const cap = scheme.cap;
  const tickedScore = scoreTickedPoints(question, ticked).score;
  const schemeProblems = scheme.problems.join(" | ");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [hintOpen, setHintOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [openOwnUrls, setOpenOwnUrls] = useState([]);

  // A row whose groups and marks disagree cannot be scored as written. Nothing on screen can
  // show that to the student, so it goes to the console where the author can see it.
  useEffect(() => {
    if (!schemeProblems) return;
    console.error(`mark scheme needs fixing (${question.id}): ${schemeProblems}`);
  }, [question.id, schemeProblems]);

  const sourceTableUrl = isCompleteTable
    ? normalizeCompleteTableOptions(question.options).sourceTableImage
    : null;
  const ownUrls = (question.stem_image_urls || []).filter(
    (u) => (!sharedUrlSet || !sharedUrlSet.has(u)) && u !== sourceTableUrl
  );
  const ownMedia = normalizeMediaList(ownUrls);
  const clickableMedia = [...ownMedia, ...sharedMedia];

  // Some MCQ rows have their four choices printed inside the figure, so every option text is empty.
  // Rendering "Option A" next to a picture of the choices reads like a broken button: the letter
  // stands on its own and one line says where the choices are.
  const optionsAreInTheFigure =
    isMcq &&
    options.length > 0 &&
    options.every(({ text }) => !String(text ?? "").trim()) &&
    clickableMedia.length > 0;

  function toggleOwnUrl(url) {
    setOpenOwnUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  }

  function handleSelectInlineRef(item) {
    if (!item) return;
    if (ownMedia.some((m) => m.url === item.url)) {
      if (ownMedia.length >= 2) toggleOwnUrl(item.url);
      return;
    }
    onOpenGroupMedia?.(item);
  }

  const canWatch = !exam;
  const showVideo = videoOpen && canWatch;
  const submitted =
    review ||
    (isMcq || isMcqTable
      ? selected !== null
      : isTickTable
        ? tickTableSubmitted
        : isMatching
          ? matchingSubmitted
          : isCompleteTable
            ? completeTableSubmitted
            : isDistinctAnswers
              ? distinctSubmitted
              : isNumeric
                ? numericSubmitted
                : isComparison
                  ? comparisonSubmitted
                  : isLabelDiagram
                    ? labelSubmitted
                    : selfMarks !== null);

  const startedAt = useRef(draft.startedAt ?? Date.now());
  // The written-answer box grows with what the student types and is not
  // draggable: the resize handle in the corner only ever gets in the way.
  const answerBoxRef = useRef(null);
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

  async function patchAnswer(fields) {
    if (guest || !draft.answerId) return;
    await supabase.from("user_answers").update(fields).eq("id", draft.answerId);
  }

  async function saveAnswer(fields) {
    if (guest) return true;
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
    if (exam) {
      onDraft({ selected: selected === key ? null : key });
      return;
    }
    if (review || selected) return;
    onDraft({ selected: key });
    const isCorrect = key === question.correct_option;
    const maxMarks = Number(question.max_marks) > 0 ? Number(question.max_marks) : 1;
    onAnswered(question.id, isCorrect ? "correct" : "wrong", key, { marks: isCorrect ? maxMarks : 0, max: maxMarks });
    if (guest) return;
    await saveAnswer({
      selected_option: key,
      is_correct: isCorrect,
      marks_awarded: isCorrect ? question.max_marks : 0,
      marking_status: "auto_marked",
    });
  }

  async function submitTickTable(finalSelection) {
    if (exam || review || tickTableSubmitted) return;
    const graded = gradeTickTable(question, finalSelection);
    onDraft({ tickTableSelected: finalSelection, tickTableSubmitted: true });
    const resultStatus = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
    onAnswered(question.id, resultStatus, graded, { marks: graded.score, max: graded.maxMarks });
    if (guest) return;
    await saveAnswer({
      answer_text: JSON.stringify(finalSelection),
      is_correct: graded.isCorrect,
      marks_awarded: graded.score,
      marking_status: "auto_marked",
    });
  }

  // A bank item is one mark against the keys the paper accepts, which is the mcq rule with
  // `accepted` instead of a single `correct_option`.
  async function chooseBankItem(key) {
    if (exam) {
      onDraft({ selected: selected === key ? null : key });
      return;
    }
    if (review || selected) return;
    const graded = gradeBankSelection(question, key);
    onDraft({ selected: key });
    onAnswered(question.id, graded.isCorrect ? "correct" : "wrong", key, {
      marks: graded.score,
      max: graded.maxMarks,
    });
    if (guest) return;
    await saveAnswer({
      selected_option: key,
      is_correct: graded.isCorrect,
      marks_awarded: graded.score,
      marking_status: "auto_marked",
    });
  }

  // An equation is marked by the mode the row declares: coefficients for balance, the assembled
  // equation for complete, and the accepted forms for write.
  async function submitEquation(text) {
    if (exam || review || equationSubmitted) return;
    const mode = question?.options?.mode ?? "write";
    let graded;
    if (mode === "balance") {
      const coefficients = String(text ?? "")
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((value) => Number(value));
      graded = gradeBalance(question, coefficients);
    } else if (mode === "complete") {
      const answers = String(text ?? "")
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((chunk) => {
          const match = /^(\d*)(.+)$/.exec(chunk);
          return { coef: match && match[1] ? Number(match[1]) : 1, formula: match ? match[2] : chunk };
        });
      graded = gradeComplete(question, answers);
    } else {
      graded = gradeEquation(question, text);
    }
    onDraft({ equationAnswer: text, equationSubmitted: true });
    onAnswered(question.id, graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong", text, {
      marks: graded.score,
      max: graded.maxMarks,
    });
    if (guest) return;
    await saveAnswer({
      answer_text: text,
      is_correct: graded.isCorrect,
      marks_awarded: graded.score,
      marking_status: "auto_marked",
    });
  }

  async function submitMatching(finalPairs) {    if (exam || review || matchingSubmitted) return;
    const graded = gradeMatching(question, finalPairs);
    onDraft({ matchingPairs: finalPairs, matchingSubmitted: true });
    const resultStatus = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
    onAnswered(question.id, resultStatus, graded, { marks: graded.score, max: graded.maxMarks });
    if (guest) return;
    await saveAnswer({
      answer_text: JSON.stringify(finalPairs),
      is_correct: graded.isCorrect,
      marks_awarded: graded.score,
      marking_status: "auto_marked",
    });
  }

  async function submitCompleteTable(finalAnswers) {
    if (exam || review || completeTableSubmitted || tableChecking) return;
    setTableSecondOpinion(null);
    const graded = gradeCompleteTable(question, finalAnswers);

    onDraft({ completeTableAnswers: finalAnswers, completeTableSubmitted: true });
    const resultStatus = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
    onAnswered(question.id, resultStatus, graded, { marks: graded.score, max: graded.maxMarks });
    if (guest) return;
    await saveAnswer({
      answer_text: JSON.stringify(finalAnswers),
      is_correct: graded.isCorrect,
      marks_awarded: graded.score,
      marking_status: "auto_marked",
    });
  }

  async function submitLabelDiagram(finalAnswers) {
    if (exam || review || labelSubmitted) return;
    const graded = gradeLabelDiagram(question, finalAnswers);
    onDraft({ labelAnswers: finalAnswers, labelSubmitted: true });
    const resultStatus = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
    onAnswered(question.id, resultStatus, graded, { marks: graded.score, max: graded.maxMarks });
    if (guest) return;
    await saveAnswer({
      answer_text: JSON.stringify(finalAnswers),
      is_correct: graded.isCorrect,
      marks_awarded: graded.score,
      marking_status: "auto_marked",
    });
  }

  async function submitDistinctAnswers(finalAnswers) {
    if (exam || review || distinctSubmitted) return;
    const graded = gradeDistinctAnswers(question, finalAnswers);
    onDraft({ distinctAnswers: finalAnswers, distinctSubmitted: true });
    const resultStatus = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
    onAnswered(question.id, resultStatus, graded, { marks: graded.score, max: graded.maxMarks });
    if (guest) return;
    await saveAnswer({
      answer_text: JSON.stringify(finalAnswers),
      is_correct: graded.isCorrect,
      marks_awarded: graded.score,
      marking_status: "auto_marked",
    });
  }

  async function submitNumericAnswer(finalAnswer) {
    if (exam || review || numericSubmitted) return;
    const graded = gradeNumericAnswer(question, finalAnswer);
    onDraft({ numericAnswer: finalAnswer, numericSubmitted: true });
    const resultStatus = graded.answerComplete ? "correct" : graded.score > 0 ? "partial" : "wrong";
    onAnswered(question.id, resultStatus, graded, { marks: graded.score, max: graded.maxMarks });
    if (guest) return;
    await saveAnswer({
      answer_text: JSON.stringify(finalAnswer),
      is_correct: graded.isCorrect,
      marks_awarded: graded.score,
      marking_status: "auto_marked",
    });
  }

  async function submitComparison(finalAnswers) {
    if (exam || review || comparisonSubmitted) return;
    const graded = gradeComparison(question, finalAnswers);
    onDraft({ comparisonAnswers: finalAnswers, comparisonSubmitted: true });
    const resultStatus = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
    onAnswered(question.id, resultStatus, graded, { marks: graded.score, max: graded.maxMarks });
    if (guest) return;
    await saveAnswer({
      answer_text: JSON.stringify(finalAnswers),
      is_correct: graded.isCorrect,
      marks_awarded: graded.score,
      marking_status: "auto_marked",
    });
  }

  async function submitSelfMark(marks) {
    if (selfMarks !== null) return;
    onDraft({ selfMarks: marks });
    const full = marks >= question.max_marks;
    const result = full ? "correct" : marks > 0 ? "partial" : "wrong";
    const maxMarks = Number(question.max_marks) > 0 ? Number(question.max_marks) : 1;
    onAnswered(question.id, result, result, { marks, max: maxMarks });
    if (guest) return;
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
    if (!has && !canTickPoint(scheme, ticked, i)) return;
    onDraft({ ticked: has ? ticked.filter((x) => x !== i) : [...ticked, i] });
  }

  async function confirmScore() {
    if (selfMarks !== null || saving) return;
    const marks = tickedScore;
    const saved = await saveAnswer({
      answer_text: answerText.trim() || null,
      is_correct: marks >= cap,
      marks_awarded: marks,
      marking_status: "self_marked",
    });
    if (!saved) return;
    onDraft({ selfMarks: marks });
    const result = marks >= cap ? "correct" : marks > 0 ? "partial" : "wrong";
    onAnswered(question.id, result, result, { marks, max: Number(cap) > 0 ? Number(cap) : marks });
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
  const answerInputId = `answer-${question.id}`;

  useEffect(() => {
    const el = answerBoxRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [answerText]);

  const wide = isDesktop && showVideo;
  useEffect(() => {
    onWide?.(wide);
    return () => onWide?.(false);
  }, [wide, onWide]);

  return (
    <div className={cx("grid gap-6", wide ? "lg:grid-cols-[minmax(0,1fr)_480px]" : "mx-auto max-w-3xl")}>
      <div className="min-w-0 space-y-6">
        <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-none sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs font-medium">
              {!inGroup && (
                <span className="rounded-full bg-muted px-2.5 py-1 text-foreground">
                  {paperShort(question.paper)}
                </span>
              )}
              {!inGroup && sourceLabel && (
                <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
                  {sourceLabel}
                </span>
              )}
              {question.question_number && (
                <span
                  className={cx(
                    "rounded-full px-2.5 py-1",
                    inGroup
                      ? "bg-primary/10 font-semibold text-primary"
                      : "bg-muted text-muted-foreground"
                  )}
                >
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

          {prerequisite && <PrerequisiteCard row={prerequisite} />}

          {!inGroup && question.shared_stem?.trim() && (
            <div className="mt-5 rounded-xl border border-border/60 bg-muted/40 p-4 text-sm leading-relaxed">
              <RichStemText
                text={question.shared_stem}
                media={clickableMedia}
                onSelectMedia={handleSelectInlineRef}
              />
            </div>
          )}

          {question.stem?.trim() && (
            <RichStemText
              text={question.stem}
              media={clickableMedia}
              onSelectMedia={handleSelectInlineRef}
              className="mt-5 text-base leading-relaxed sm:text-lg"
            />
          )}

          {ownMedia.length > 0 && (
            <InlineMediaViewer
              media={ownMedia}
              openUrls={openOwnUrls}
              onToggleMedia={(item) => toggleOwnUrl(item.url)}
              className="mt-4"
            />
          )}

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
            <div className="pop-in mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
              <p className="mb-1 flex items-center gap-1.5 font-semibold">
                <Lightbulb className="size-4" /> Hint
              </p>
              {question.hint || "There's no hint for this question."}
            </div>
          )}

          <div className="mt-5 space-y-3">
            {!exam && (
              <>
                {question.video_url ? (
                  <VideoButton unlocked={canWatch} open={showVideo} onClick={toggleVideo} />
                ) : null}
                {!isDesktop && (
                  <Collapse open={showVideo}>
                    <div className="pt-3">
                      <VideoPanel videoUrl={question.video_url} onClose={closeVideo} />
                    </div>
                  </Collapse>
                )}
              </>
            )}
            <AssistantHelp question={question} />
          </div>

          {kind === BANK_SELECTION ? (
            <BankSelectionQuestion
              question={question}
              selected={selected}
              onSelect={chooseBankItem}
              exam={exam}
              review={review}
            />
          ) : kind === EQUATION_BALANCE || kind === EQUATION_COMPLETE || kind === EQUATION_WRITE ? (
            <EquationAnswer
              question={question}
              value={equationAnswer}
              onChange={(text) => onDraft({ equationAnswer: text })}
              onSubmit={submitEquation}
              submitted={equationSubmitted}
              exam={exam}
              review={review}
            />
          ) : isMcq ? (
            <>
              {optionsAreInTheFigure && (
                <p className="mt-8 text-sm text-muted-foreground">
                  The choices are in the figure above. Pick the letter that matches it.
                </p>
              )}
              <div className={cx("space-y-3", optionsAreInTheFigure ? "mt-3" : "mt-8")} role="radiogroup" aria-label="Answer options">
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
                        "tap flex w-full items-center gap-3 rounded-xl border p-4 text-left text-sm transition disabled:cursor-default sm:text-base",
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
                      <span className="flex-1">{text || (optionsAreInTheFigure ? null : `Option ${key}`)}</span>
                      {state === "correct" && <CircleCheck className="size-5 shrink-0" />}
                      {state === "wrong" && <CircleX className="size-5 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* A single choice gets no reveal: the student finds out the moment they pick, so there
                  is nothing to open first and no button here. */}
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
          ) : isMcqTable ? (
            <McqTableQuestion
              question={question}
              selected={selected}
              onSelect={chooseOption}
              exam={exam}
              review={review}
            />
          ) : isTickTable ? (
            <TickTableQuestion
              question={question}
              selection={tickTableSelected}
              onChangeSelection={(nextSel) => onDraft({ tickTableSelected: nextSel })}
              submitted={tickTableSubmitted}
              exam={exam}
              onSubmit={submitTickTable}
              saving={saving}
            />
          ) : isMatching ? (
            <MatchingQuestion
              question={question}
              pairs={matchingPairs}
              onChangePairs={(nextPairs) => onDraft({ matchingPairs: nextPairs })}
              submitted={matchingSubmitted}
              exam={exam}
              onSubmit={submitMatching}
              saving={saving}
            />
          ) : isCompleteTable ? (
            <CompleteTableQuestion
              question={question}
              answers={completeTableAnswers}
              onChangeAnswers={(nextAns) => onDraft({ completeTableAnswers: nextAns })}
              submitted={completeTableSubmitted}
              checking={tableChecking}
              secondOpinionAccepted={tableSecondOpinion}
              exam={exam}
              onSubmit={submitCompleteTable}
              saving={saving}
            />
          ) : isLabelDiagram ? (
            <LabelDiagramQuestion
              question={question}
              answers={labelAnswers}
              onChangeAnswers={(nextAns) => onDraft({ labelAnswers: nextAns })}
              submitted={labelSubmitted}
              exam={exam}
              onSubmit={submitLabelDiagram}
              saving={saving}
            />
          ) : isDistinctAnswers ? (
            <DistinctAnswersQuestion
              question={question}
              answers={distinctAnswers}
              onChangeAnswers={(nextAns) => onDraft({ distinctAnswers: nextAns })}
              submitted={distinctSubmitted}
              exam={exam}
              onSubmit={submitDistinctAnswers}
              saving={saving}
            />
          ) : isNumeric ? (
            <NumericAnswerQuestion
              question={question}
              answer={numericAnswer}
              onChangeAnswer={(nextAns) => onDraft({ numericAnswer: nextAns })}
              submitted={numericSubmitted}
              exam={exam}
              onSubmit={submitNumericAnswer}
              saving={saving}
            />
          ) : isComparison ? (
            <ComparisonPairsQuestion
              question={question}
              answers={comparisonAnswers}
              onChangeAnswers={(nextAns) => onDraft({ comparisonAnswers: nextAns })}
              submitted={comparisonSubmitted}
              exam={exam}
              onSubmit={submitComparison}
              saving={saving}
            />
          ) : (
            <div className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor={answerInputId} className="text-sm font-medium">
                  Your answer <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <textarea
                  id={answerInputId}
                  ref={answerBoxRef}
                  rows={8}
                  value={answerText}
                  onChange={(e) => {
                    onDraft({ text: e.target.value });
                    const el = e.target;
                    el.style.height = "auto";
                    el.style.height = `${el.scrollHeight}px`;
                  }}
                  readOnly={revealed}
                  placeholder={
                    review
                      ? "No answer was typed."
                      : exam
                        ? "Type your answer here or solve on paper. You will grade yourself after you submit the paper..."
                        : "Type your answer here or solve on paper, then reveal the Mark Scheme to grade yourself..."
                  }
                  className="w-full resize-none overflow-hidden rounded-xl border border-border/60 bg-background px-4 py-3 text-base leading-relaxed outline-none transition placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/25 read-only:opacity-80 sm:text-sm"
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
                    <div className="pop-in rounded-xl border border-border/60 bg-muted/40 p-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold">Mark scheme</h3>
                        <p className="text-xs text-muted-foreground">
                          {answerText.trim() ? "Tick each point you made." : "Tick each point your answer needs."} You
                          can award at most {cap} {cap === 1 ? "mark" : "marks"}
                          {scheme.groups.some((g) => g.cap !== null)
                            ? ", and no more than a group allows from that group"
                            : ""}
                          .
                        </p>
                      </div>
                      <ul className="mt-3 space-y-2">
                        {points.map((point, i) => {
                          const checked = ticked.includes(i);
                          const locked = selfMarks !== null;
                          const capped = !checked && !canTickPoint(scheme, ticked, i);
                          const group = point.group ? scheme.groups.find((g) => g.id === point.group) : null;
                          const startsGroup = group && points[i - 1]?.group !== group.id;
                          return (
                            <li key={i}>
                              {startsGroup && (
                                <p className="mb-1 mt-3 text-xs font-medium text-muted-foreground">
                                  {group.id.charAt(0).toUpperCase() + group.id.slice(1)}
                                  {group.cap !== null
                                    ? ` (up to ${group.cap} ${group.cap === 1 ? "mark" : "marks"})`
                                    : ""}
                                </p>
                              )}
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
                                  disabled={locked || capped || point.avp}
                                  onChange={() => togglePoint(i)}
                                  className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
                                />
                                <span className="min-w-0 flex-1">
                                  <KeywordText text={point.text} />
                                  {point.avp && (
                                    <span className="mt-1 block text-xs text-muted-foreground">
                                      An examiner may accept this, but it is not a mark you can claim here.
                                    </span>
                                  )}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : (
                    <div className="pop-in rounded-xl border border-border/60 bg-muted/40 p-5">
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
                          className="block h-auto max-h-96 max-w-full rounded-lg border border-border bg-white object-contain"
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

          {/* Every format that has a scheme to reveal gets the same button, before the answer is
              written as well as after: a student who would rather read the answers than write one
              presses it, and the question still counts as attempted because nothing here is saved.
              It renders nothing for a format whose scheme is somewhere else (written's tick-list,
              mcq's status line) and nothing for a row with no answers to show. */}
          {!exam && <MarkSchemeReveal question={question} answered={submitted} />}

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

      {wide && (
        <aside className="min-w-0 lg:sticky lg:top-[calc(var(--header-h)+1rem)] lg:self-start">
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
