import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Flag as FinishIcon,
  Lock,
  Timer,
} from "lucide-react";

import Modal from "../components/Modal";
import QuestionSkeleton from "../components/QuestionSkeleton";
import QuestionCard from "../components/QuestionCard";
import UpgradeModal from "../components/UpgradeModal";
import { clearActiveSession, readActiveSession, saveActiveSession } from "../lib/activeSession";
import { latestMissedIds } from "../lib/analytics";
import { pointsOf } from "../lib/markScheme";
import { useAuth } from "../lib/auth";
import { freeNote, useFreeTopics } from "../lib/freeTopics";
import {
  applyPaperFilter,
  applyYearRangeFilter,
  cambridgeTrack,
  EXAM_MINUTES,
  formatTime,
  paperShort,
  sessionLabel,
  visiblePapers,
} from "../lib/practice";
import { arrangeGroups, buildSet, limitFromParam, MAX_FETCH, parseTopicIds } from "../lib/questionSet";
import { supabase } from "../lib/supabase";
import { useYear9Scope } from "../lib/useCorePapers";
import { cx } from "../lib/utils";

const CHIP_TONES = {
  correct: "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  partial: "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  wrong: "border-red-500 bg-red-500/15 text-red-700 dark:text-red-300",
  answered: "border-primary bg-accent text-accent-foreground",
};

const ignoreWide = () => {}; // vertical layout: each question widens itself, the page does not

function Message({ children }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export default function PracticeSession() {
  const [params] = useSearchParams();
  const { user, board, isPro, profile } = useAuth(); // board = the student's locked exam board
  const yearScope = useYear9Scope(profile); // Year 9 Cambridge: Core papers only
  const vertical = profile?.practice_layout === "vertical"; // all questions in one scrolling page
  const freeTopics = useFreeTopics(board); // which chapters are free (for the wording only)
  const resume = params.get("resume") === "1"; // "Continue Practicing" from the dashboard

  const mode = params.get("mode") || "classified";
  // One or more chapters: ?topics=1,5 (or the older ?topic=5)
  const topicKey = parseTopicIds(params).join(",");
  const topicIds = useMemo(() => (topicKey ? topicKey.split(",").map(Number) : []), [topicKey]);
  const shuffle = params.get("shuffle") === "1";
  const limit = limitFromParam(params.get("limit"));
  const paper = params.get("paper");
  cconst yearRange = params.get("years") || params.get("yearRange") || "recent";
  const year = params.get("year");
  const sessionParam = params.get("session");
  const variant = params.get("variant");

  // Tutor mode: instant feedback. Exam mode: nothing is revealed until "Submit Paper".
  // Past papers default to exam mode, everything else to tutor mode.
  const styleParam = params.get("style");
  const style =
    styleParam === "exam" || styleParam === "tutor" ? styleParam : mode === "past" ? "exam" : "tutor";
  const exam = style === "exam";
  const minutes = mode === "past" ? EXAM_MINUTES[paper] ?? null : null;
  const duration = minutes ? minutes * 60 : null; // seconds; null = stopwatch instead of countdown

  const [questions, setQuestions] = useState(null);
  const [error, setError] = useState(false);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState({}); // question id -> correct | partial | wrong
  const [bookmarks, setBookmarks] = useState(() => new Set());
  const [finished, setFinished] = useState(false);
  const [chapters, setChapters] = useState(null); // the chosen chapters: [{ title, chapter_number }]
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [wide, setWide] = useState(false); // the side video is open: use the full page width
  const [resumeTitle, setResumeTitle] = useState(null); // title of a resumed session
  const [resumeMissing, setResumeMissing] = useState(false);

  // Answers live here (not inside each question) so they survive moving between questions
  const [drafts, setDrafts] = useState({});
  const draftsRef = useRef({});
  draftsRef.current = drafts;
  const patchDraft = useCallback(
    (id, patch) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } })),
    []
  );

  // Exam mode state
  const [submitted, setSubmitted] = useState(false); // paper handed in
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [usedSeconds, setUsedSeconds] = useState(0);
  const [examElapsed, setExamElapsed] = useState(0);
  const [examError, setExamError] = useState("");
  const startRef = useRef(null);
  const navRef = useRef(null); // the row of question-number pills
  // Keep the current question's pill in view (scrolls only the pill row, never the page)
  useEffect(() => {
    const row = navRef.current;
    const el = row?.querySelector('[aria-current="true"]');
    if (!row || !el) return;
    const left = el.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft - (row.clientWidth - el.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [index]);
  const endedRef = useRef(false); // the student finished this session: never save it as "unfinished" again

  // Load the questions for the chosen filters
  const paramKey = params.toString();
  const trackKey = cambridgeTrack(profile, board); // core9 / year10 / other: changes the pool
  const everyVisible = visiblePapers(profile, board, ""); // all paper values this student may see
  useEffect(() => {
    if (!board) return; // wait until the profile (and so the board) has loaded
    if (yearScope.pending) return; // wait until we know whether Core mode applies
    let cancelled = false;
    setQuestions(null);
    setError(false);
    setIndex(0);
    setResults({});
    setFinished(false);
    setDrafts({});
    setSubmitted(false);
    setConfirmOpen(false);
    setExamError("");
    setExamElapsed(0);
    setResumeTitle(null);
    setResumeMissing(false);
    endedRef.current = false;
    startRef.current = null;

    async function load() {
      // Pick up where the student left off: the same questions, position and answers
      if (resume) {
        const saved = readActiveSession(user?.id, board);
        if (!saved) {
          setResumeMissing(true);
          return setQuestions([]);
        }
        const { data, error } = await supabase
          .from("questions")
          .select("*, topic:topics(chapter_number, title)")
          .eq("board", board)
          .in("id", saved.questionIds);
        if (cancelled) return;
        if (error) return setError(true);
        const byId = new Map(data.map((q) => [q.id, q]));
        const ordered = saved.questionIds.map((id) => byId.get(id)).filter(Boolean); // deleted questions drop out
        if (ordered.length === 0) {
          clearActiveSession(user?.id);
          setResumeMissing(true);
          return setQuestions([]);
        }
        const keep = new Set(ordered.map((q) => q.id));
        const only = (obj) => Object.fromEntries(Object.entries(obj).filter(([id]) => keep.has(id)));
        setResults(only(saved.answers));
        setDrafts(only(saved.drafts));
        setIndex(Math.min(Math.max(saved.currentIndex, 0), ordered.length - 1));
        setResumeTitle(saved.sessionTitle);
        return setQuestions(ordered);
      }

      if (mode === "bookmarks") {
        const { data, error } = await supabase
          .from("bookmarks")
          .select("created_at, question:questions(*)")
          .order("created_at", { ascending: false })
          .limit(200);
        if (cancelled) return;
        if (error) return setError(true);
        return setQuestions(
          data
            .map((b) => b.question)
            .filter((q) => q && q.board === board && (!everyVisible || everyVisible.includes(q.paper)))
        );
      }

      // Questions whose latest attempt was not full marks
      if (mode === "wrong") {
        const { data: attempts, error: attemptsError } = await supabase
          .from("user_answers")
          .select("question_id, is_correct, marks_awarded, attempted_at, question:questions(board, max_marks)")
          .order("attempted_at", { ascending: false })
          .limit(2000);
        if (cancelled) return;
        if (attemptsError) return setError(true);

        // Only this student's board, newest attempt per question, anything short of full marks
        const ids = latestMissedIds(attempts.filter((a) => a.question?.board === board)).slice(0, 200);
        if (ids.length === 0) return setQuestions([]);

        const { data, error } = await supabase
          .from("questions")
          .select("*, topic:topics(chapter_number, title)")
          .eq("board", board)
          .in("id", ids);
        if (cancelled) return;
        if (error) return setError(true);
        return setQuestions(everyVisible ? data.filter((q) => everyVisible.includes(q.paper)) : data);
      }

      // Which paper values this student may see for this link (null = no restriction, [] = none)
      const values = visiblePapers(profile, board, paper);
      if (values && values.length === 0) return setQuestions([]);
      // A past paper is one real paper, so only that paper is fetched (never Paper 1 mixed into Paper 2)
      if (mode === "past" && values && !values.includes(paper)) return setQuestions([]);

      let q = supabase
        .from("questions")
        .select("*, topic:topics(chapter_number, title)")
        .eq("is_published", true)
        .eq("board", board);

      if (mode === "past") {
        q = q.eq("paper", paper).eq("year", Number(year)).eq("session", sessionParam);
        if (variant) q = q.eq("variant", Number(variant));
        q = q
          .order("variant", { ascending: true })
          .order("question_number", { ascending: true })
          .order("sub_label", { ascending: true });
      } else {
        if (topicIds.length === 0) return setQuestions([]);
        q = q.in("topic_id", topicIds);
        q = applyPaperFilter(q, values); // a group (e.g. Paper 1 + 2) is one filter, so no question repeats
        q = applyYearRangeFilter(q, yearRange);
        q = q
          .order("topic_id", { ascending: true })
          .order("year", { ascending: false })
          .order("question_number", { ascending: true });
      }

      // Classified sets are mixed and cut to size here, after loading every match
      const classified = mode === "classified";
      const { data, error } = await q.limit(classified ? MAX_FETCH : 200);
      if (cancelled) return;
      if (error) return setError(true);
      setQuestions(classified ? buildSet(data, { shuffle, limit }) : arrangeGroups(data));
    }
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramKey, board, yearScope.pending, trackKey]);

  // Names of the chosen chapters, for the page title and the paywall
  useEffect(() => {
    if (mode !== "classified" || topicIds.length === 0 || !board) return;
    let cancelled = false;
    supabase
      .from("topics")
      .select("title, chapter_number, is_free_topic")
      .in("id", topicIds)
      .eq("board", board)
      .order("chapter_number")
      .then(({ data }) => !cancelled && setChapters(data ?? []));
    return () => {
      cancelled = true;
    };
  }, [mode, topicIds, board]);

  const topicTitle =
    !chapters || chapters.length === 0
      ? ""
      : chapters.length === 1
        ? chapters[0].title
        : `${chapters.length} chapters mixed`;
  const topicSubtitle =
    chapters && chapters.length > 1 ? `Chapters ${chapters.map((c) => c.chapter_number).join(", ")}` : "";

  // Which questions this student has bookmarked
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    supabase
      .from("bookmarks")
      .select("question_id")
      .then(({ data }) => setBookmarks(new Set((data ?? []).map((b) => b.question_id))));
  }, [userId]);

  // Jump to the top whenever the question changes (one question per page) or the session ends
  useEffect(() => {
    if (!vertical) window.scrollTo({ top: 0 });
  }, [index, vertical]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [finished, submitted]);

  // Vertical layout: bring a question into view
  const scrollToQuestion = useCallback((i) => {
    setIndex(i);
    document.getElementById(`question-${i}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);
  // ...and after resuming, return to where the student was
  const resumedAt = useRef(null);
  useEffect(() => {
    if (resumeTitle !== null && vertical && questions?.length) resumedAt.current = index;
    if (resumedAt.current && questions?.length) {
      const target = resumedAt.current;
      resumedAt.current = null;
      requestAnimationFrame(() => document.getElementById(`question-${target}`)?.scrollIntoView({ block: "start" }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeTitle, questions]);

  // ---------- Exam mode: clock, auto-submit, hand in ----------
  const examRunning = exam && !submitted && Boolean(questions?.length);

  useEffect(() => {
    if (!examRunning) return;
    if (!startRef.current) startRef.current = Date.now();
    const t = setInterval(
      () => setExamElapsed(Math.floor((Date.now() - startRef.current) / 1000)),
      1000
    );
    return () => clearInterval(t);
  }, [examRunning]);

  // Ask before the page is closed or refreshed in the middle of an exam
  useEffect(() => {
    if (!examRunning) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [examRunning]);

  async function submitPaper() {
    if (!examRunning || submitting) return;
    setSubmitting(true);
    setConfirmOpen(false);

    const used = Math.floor((Date.now() - (startRef.current ?? Date.now())) / 1000);
    const perQuestion = Math.round(used / questions.length);
    const latest = draftsRef.current;
    const rows = [];
    const nextResults = {};
    for (const q of questions) {
      const d = latest[q.id];
      if (q.format === "mcq" && d?.selected) {
        const ok = d.selected === q.correct_option;
        nextResults[q.id] = ok ? "correct" : "wrong";
        rows.push({
          user_id: userId,
          question_id: q.id,
          selected_option: d.selected,
          is_correct: ok,
          marks_awarded: ok ? q.max_marks : 0,
          marking_status: "auto_marked",
          time_spent_seconds: perQuestion,
        });
      }
    }

    setUsedSeconds(used);
    setResults(nextResults);
    setIndex(0);
    setSubmitted(true); // reveals everything
    setSubmitting(false);

    // Written answers are saved when the student self-marks them in the review
    if (rows.length) {
      const { data, error } = await supabase
        .from("user_answers")
        .insert(rows)
        .select("id, question_id");
      if (error) {
        setExamError("Your multiple-choice answers couldn't be saved. Check your connection.");
      } else {
        data.forEach((row) => patchDraft(row.question_id, { answerId: row.id }));
      }
    }
  }

  // Time ran out: hand the paper in automatically
  const remaining = duration ? Math.max(0, duration - examElapsed) : null;
  useEffect(() => {
    if (examRunning && duration && examElapsed >= duration) submitPaper();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examElapsed]);

  async function toggleBookmark(questionId) {
    const has = bookmarks.has(questionId);
    const flip = (prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    };
    setBookmarks(flip); // update instantly

    const { error } = has
      ? await supabase.from("bookmarks").delete().eq("user_id", userId).eq("question_id", questionId)
      : await supabase.from("bookmarks").insert({ user_id: userId, question_id: questionId });
    if (error) setBookmarks(flip); // put it back if saving failed
  }

  const title = resumeTitle
    ? resumeTitle
    : mode === "bookmarks"
      ? "My bookmarks"
      : mode === "wrong"
        ? "My wrong answers"
        : mode === "past"
          ? `${paperShort(paper)} · ${sessionLabel(sessionParam)} ${year}${variant ? ` · Variant ${variant}` : ""}`
          : topicTitle || "Classified practice";

  // Keep the unfinished session so the dashboard can offer "Continue Practicing".
  // Exam mode is not saved (the clock cannot be paused). A finished or fully answered session is cleared.
  useEffect(() => {
    if (!userId || exam || !board || !questions?.length) return;
    const answered = Object.keys(results).length;
    if (finished || answered >= questions.length) {
      endedRef.current = true;
      return clearActiveSession(userId);
    }
    if (endedRef.current || answered === 0) return; // nothing worth resuming
    const firstOpen = questions.findIndex((q) => !results[q.id]);
    saveActiveSession(userId, {
      sessionTitle: title,
      questionIds: questions.map((q) => q.id),
      currentIndex: vertical ? Math.max(0, firstOpen) : index,
      answers: results,
      drafts,
      mode,
      style,
      board,
      updatedAt: Date.now(),
    });
  }, [userId, exam, board, questions, results, drafts, index, finished, title, mode, style, vertical]);

  const header = (
    <div className="mb-6">
      <Link
        to="/practice"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to practice
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          {exam ? "Exam mode" : "Tutor mode"}
        </span>
      </div>
      {mode === "classified" && topicSubtitle && (
        <p className="mt-1 text-sm text-muted-foreground">
          {topicSubtitle}
          {shuffle ? " · shuffled" : ""}
          {limit ? ` · up to ${limit} questions` : ""}
        </p>
      )}
    </div>
  );

  if (!board) {
    return (
      <>
        <div className="mx-auto max-w-3xl">{header}</div>
        <QuestionSkeleton />
      </>
    );
  }
  // Free plan: only the trial chapter. Past papers need Pro.
  const locked =
    !isPro &&
    (mode === "past" ||
      (mode === "classified" && Boolean(chapters?.some((c) => !c.is_free_topic))));
  if (locked) {
    return (
      <>
        {header}
        <div className="mx-auto max-w-md rounded-2xl border border-border/60 bg-card p-8 text-center shadow-none">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            <Lock className="size-6" />
          </span>
          <h2 className="mt-4 text-lg font-semibold">
            {mode === "past" ? "Past papers are part of Pasty Pro" : "These chapters are part of Pasty Pro"}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {freeNote(freeTopics, "free to try")} Upgrade to unlock everything for your exam board.
          </p>
          <button
            type="button"
            onClick={() => setUpgradeOpen(true)}
            className="mt-6 inline-flex h-11 items-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Upgrade to Pasty Pro
          </button>
        </div>
        <UpgradeModal
          open={upgradeOpen}
          onClose={() => setUpgradeOpen(false)}
          reason={mode === "past" ? "Past papers are part of Pasty Pro." : "Some of these chapters are part of Pasty Pro."}
        />
      </>
    );
  }
  if (error) {
    return (
      <>
        {header}
        <Message>Couldn't load questions. Please refresh the page.</Message>
      </>
    );
  }
  if (questions === null) {
    return (
      <>
        <div className="mx-auto max-w-3xl">{header}</div>
        <QuestionSkeleton />
      </>
    );
  }
  if (questions.length === 0) {
    return (
      <>
        {header}
        <Message>
          {resumeMissing
            ? "There is no unfinished session to continue. Start a new practice from the Practice page."
            : mode === "bookmarks"
            ? "You haven't bookmarked any questions yet. Tap Save on a question to keep it here."
            : mode === "wrong"
              ? "You have no wrong answers to redo right now. Nice work!"
              : "No questions found for these filters. Try another topic, paper or year."}
        </Message>
      </>
    );
  }

  // End-of-session summary
  if (finished) {
    const counts = { correct: 0, partial: 0, wrong: 0 };
    Object.values(results).forEach((r) => (counts[r] += 1));
    const skipped = questions.length - Object.keys(results).length;
    return (
      <>
        {header}
        <div className="mx-auto max-w-xl rounded-2xl border border-border/60 bg-card p-8 text-center shadow-none">
          <h2 className="text-xl font-semibold">Session complete</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            You answered {Object.keys(results).length} of {questions.length} questions.
          </p>
          <div className="mt-6 grid grid-cols-4 gap-3 text-sm">
            {[
              ["Correct", counts.correct, "text-emerald-600 dark:text-emerald-400"],
              ["Partial", counts.partial, "text-amber-600 dark:text-amber-400"],
              ["Wrong", counts.wrong, "text-red-600 dark:text-red-400"],
              ["Skipped", skipped, "text-muted-foreground"],
            ].map(([label, n, tone]) => (
              <div key={label} className="rounded-xl bg-muted p-3">
                <div className={cx("text-2xl font-semibold", tone)}>{n}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setFinished(false);
                setIndex(0);
              }}
              className="inline-flex h-11 items-center rounded-xl border border-border px-5 text-sm font-medium hover:bg-muted"
            >
              Review questions
            </button>
            <Link
              to="/practice"
              className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Back to practice
            </Link>
          </div>
        </div>
      </>
    );
  }

  const question = questions[index];
  const isLast = index === questions.length - 1;
  const review = exam && submitted;
  const cardMode = exam ? (submitted ? "review" : "exam") : "tutor";

  const isAnswered = (q) => {
    const d = drafts[q.id];
    return q.format === "mcq" ? Boolean(d?.selected) : Boolean(d?.text?.trim());
  };
  const answeredCount =
    exam && !submitted ? questions.filter(isAnswered).length : Object.keys(results).length;
  const unanswered = questions.length - questions.filter(isAnswered).length;

  // Score for the review screen. Written answers count once the student has marked them.
  let score = 0;
  let maxScore = 0;
  let waitingToMark = 0;
  if (review) {
    for (const q of questions) {
      maxScore += q.max_marks;
      const d = drafts[q.id];
      if (q.format === "mcq") {
        if (d?.selected && d.selected === q.correct_option) score += q.max_marks;
      } else if (d?.selfMarks != null) {
        score += d.selfMarks;
      } else {
        waitingToMark += 1;
      }
    }
  }
  const percent = maxScore ? Math.round((score / maxScore) * 100) : 0;

  const chipTone = (q) => {
    if (exam && !submitted) return isAnswered(q) ? CHIP_TONES.answered : null;
    return CHIP_TONES[results[q.id]] ?? null;
  };

  const navBase = "inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-medium transition";
  const navPrimary = cx(navBase, "bg-primary text-primary-foreground hover:opacity-90");
  const navOutline = cx(navBase, "border border-border/60 bg-transparent hover:bg-muted");

  // One blue button at a time: the paper timer bar owns it during an exam, and "Confirm Score" owns it
  // while a written answer is waiting to be confirmed. "Next" is the quiet outline button in those cases.
  const d = drafts[question.id] ?? {};
  const confirming =
    !exam && question.format !== "mcq" && pointsOf(question).length > 0 && Boolean(d.revealed) && d.selfMarks == null;
  const navButton = exam && !submitted ? navOutline : confirming ? navOutline : navPrimary;
  const narrow = "mx-auto w-full max-w-3xl";
  // Vertical layout: every question is in one page, and each one widens itself when its video opens
  const column = vertical
    ? "w-full"
    : cx("mx-auto w-full transition-[max-width] duration-300 motion-reduce:transition-none", wide ? "max-w-7xl" : "max-w-3xl");

  const endButton = review ? (
    <Link to="/practice" className={navButton}>
      Done <FinishIcon className="size-4" />
    </Link>
  ) : exam ? (
    <button type="button" onClick={() => setConfirmOpen(true)} className={navButton}>
      Submit Paper <ClipboardCheck className="size-4" />
    </button>
  ) : (
    <button type="button" onClick={() => setFinished(true)} className={navButton}>
      Finish <FinishIcon className="size-4" />
    </button>
  );

  return (
    <>
      <div className={vertical ? narrow : column}>{header}</div>

      {/* Exam mode: sticky timer bar */}
      {exam && !submitted && (
        <div className="sticky top-16 z-30 -mx-4 mb-5 border-b border-border/60 bg-background/90 px-4 py-2.5 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Timer className="size-5" />
              </span>
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {duration ? "Time left" : "Time taken"}
                </div>
                <div
                  className={cx(
                    "font-mono text-xl font-semibold leading-none tabular-nums",
                    remaining !== null && remaining <= 300
                      ? "text-destructive"
                      : remaining !== null && remaining <= 600
                        ? "text-amber-600 dark:text-amber-400"
                        : ""
                  )}
                >
                  {formatTime(duration ? remaining : examElapsed)}
                </div>
              </div>
            </div>
            <p className="hidden flex-1 text-center text-xs text-muted-foreground md:block">
              Answers, mark schemes and videos unlock after you submit.
            </p>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={submitting}
              className={cx(navPrimary, "h-10 px-4 disabled:opacity-60")}
            >
              <ClipboardCheck className="size-4" /> Submit Paper
            </button>
          </div>
          {duration && (
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-1000 ease-linear"
                style={{ width: `${(remaining / duration) * 100}%` }}
              />
            </div>
          )}
        </div>
      )}

      <div className={column}>
      {/* Exam mode: score and corrections after handing in */}
      {review && (
        <div className={cx("mb-6 rounded-2xl border border-border/60 bg-card p-6 shadow-none", vertical && narrow)}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Paper submitted
              </p>
              <p className="mt-1 text-3xl font-semibold tracking-tight">
                {score} <span className="text-muted-foreground">/ {maxScore}</span>
                <span className="ml-3 text-lg text-primary">{percent}%</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Time used {formatTime(usedSeconds)}
                {duration ? ` of ${formatTime(duration)}` : ""}
              </p>
            </div>
            <Link
              to="/practice"
              className="inline-flex h-10 items-center rounded-xl border border-border/60 px-4 text-sm font-medium transition hover:bg-muted"
            >
              Back to practice
            </Link>
          </div>
          <p className="mt-4 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
            {waitingToMark > 0
              ? `Go through each question to see the corrections and video explanations. ${waitingToMark} written ${
                  waitingToMark === 1 ? "answer is" : "answers are"
                } waiting for you to self-mark, and your score updates as you do.`
              : "Go through each question to see the corrections and video explanations."}
          </p>
          {examError && <p className="mt-3 text-xs text-destructive">{examError}</p>}
        </div>
      )}

      {/* progress + question navigator */}
      <div className={cx("mb-5 space-y-3", vertical && narrow)}>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {vertical ? `${questions.length} questions` : `Question ${index + 1} of ${questions.length}`}
          </span>
          <span>{answeredCount} answered</span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${(answeredCount / questions.length) * 100}%` }}
          />
        </div>
        {/* px/py give the ring on the current pill room (overflow clips it otherwise); min-w-0 lets the row shrink to the screen */}
        <div ref={navRef} className="flex w-full min-w-0 max-w-full gap-1.5 overflow-x-auto px-1.5 py-1.5">
          {questions.map((q, i) => (
            <button
              key={q.id}
              type="button"
              onClick={() => (vertical ? scrollToQuestion(i) : setIndex(i))}
              aria-label={`Go to question ${i + 1}`}
              aria-current={i === index}
              className={cx(
                "size-8 min-w-8 shrink-0 rounded-lg border text-xs font-medium transition",
                chipTone(q) ?? "border-border/60 bg-card text-muted-foreground hover:bg-muted",
                i === index && "ring-2 ring-primary"
              )}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>

      {vertical ? (
        <div className="space-y-10">
          {questions.map((q, i) => (
            <div key={q.id} id={`question-${i}`} className="scroll-mt-24">
              <p className="mx-auto mb-3 max-w-3xl text-sm font-medium text-muted-foreground">
                Question {i + 1} of {questions.length}
              </p>
              <QuestionCard
                question={q}
                userId={userId}
                mode={cardMode}
                draft={drafts[q.id] ?? {}}
                onDraft={(patch) => patchDraft(q.id, patch)}
                bookmarked={bookmarks.has(q.id)}
                onToggleBookmark={toggleBookmark}
                onAnswered={(id, result) => setResults((r) => ({ ...r, [id]: result }))}
                isLast={i === questions.length - 1}
                onWide={ignoreWide}
                onNext={() => {
                  if (i < questions.length - 1) scrollToQuestion(i + 1);
                  else if (!exam) setFinished(true);
                }}
              />
            </div>
          ))}
          <div className={cx(narrow, "flex justify-end")}>{endButton}</div>
        </div>
      ) : (
        <>
          <QuestionCard
            key={question.id}
            question={question}
            userId={userId}
            mode={cardMode}
            draft={drafts[question.id] ?? {}}
            onDraft={(patch) => patchDraft(question.id, patch)}
            bookmarked={bookmarks.has(question.id)}
            onToggleBookmark={toggleBookmark}
            onAnswered={(id, result) => setResults((r) => ({ ...r, [id]: result }))}
            isLast={isLast}
            onWide={setWide}
            onNext={() => {
              if (!isLast) setIndex((i) => i + 1);
              else if (!exam) setFinished(true);
            }}
          />

          <div className="mt-8 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
              className={cx(navOutline, "disabled:opacity-40")}
            >
              <ChevronLeft className="size-4" /> Previous
            </button>
            {!isLast ? (
              <button type="button" onClick={() => setIndex((i) => i + 1)} className={navButton}>
                Next <ChevronRight className="size-4" />
              </button>
            ) : review ? (
              <Link to="/practice" className={navButton}>
                Done <FinishIcon className="size-4" />
              </Link>
            ) : exam ? (
              <button type="button" onClick={() => setConfirmOpen(true)} className={navButton}>
                Submit Paper <ClipboardCheck className="size-4" />
              </button>
            ) : (
              <button type="button" onClick={() => setFinished(true)} className={navButton}>
                Finish <FinishIcon className="size-4" />
              </button>
            )}
          </div>

        </>
      )}

      </div>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Submit this paper?" maxWidth="max-w-md">
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {unanswered > 0
              ? `You have ${unanswered} unanswered ${unanswered === 1 ? "question" : "questions"}. `
              : "You have answered every question. "}
            Once you submit you can't change your answers, and the score, corrections and videos will appear.
          </p>
          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className={navOutline}
            >
              Keep working
            </button>
            <button type="button" onClick={submitPaper} className={navPrimary}>
              Submit Paper
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}