import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Flag as FinishIcon,
  Lock,
  LogOut,
  Timer,
} from "lucide-react";

import Modal from "../components/Modal";
import QuestionGroupContainer from "../components/QuestionGroupContainer";
import QuestionSkeleton from "../components/QuestionSkeleton";
import QuestionCard from "../components/QuestionCard";
import UpgradeModal from "../components/UpgradeModal";
import { clearSession, loadSession, saveSession } from "../lib/practiceSessionStore";
import { latestMissedIds } from "../lib/analytics";
import {
  gradeComparison,
  hasAnyComparisonEntry,
} from "../lib/comparisonPairs";
import { gradeCompleteTable, hasAnyTableEntry } from "../lib/completeTable";
import { gradeLabelDiagram, hasAnyLabelEntry } from "../lib/labelDiagram";
import {
  gradeDistinctAnswers,
  hasAnyDistinctEntry,
} from "../lib/distinctAnswers";
import { gradeNumericAnswer, hasAnyNumericEntry } from "../lib/numericAnswer";
import { pointsOf } from "../lib/markScheme";
import { useAuth } from "../lib/auth";
import { SESSION_REVIEW_VIDEO_NOTE } from "../lib/copyClaims";
import { freeNote, useFreeTopics } from "../lib/freeTopics";
import { usePilot } from "../lib/maintenance";
import PilotCard from "../components/PilotCard";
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
import { missingPrerequisites, prerequisiteRowsFor } from "../lib/prerequisites";
import { parseTypeKeys, typesFilter, typesSubtitle, typesTitle } from "../lib/questionTypes";
import { supabase } from "../lib/supabase";
import { MASCOT_BREAK_EVERY, MASCOT_BREAK_MINUTES, mascotSignal } from "../lib/mascot";
import { gradeMatching, hasAnyLink } from "../lib/matching";
import { gradeTickTable, hasAnyTick } from "../lib/tickTable";
import { useYear9Scope } from "../lib/useCorePapers";
import { cx } from "../lib/utils";

const CHIP_TONES = {
  correct: "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  partial: "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  wrong: "border-red-500 bg-red-500/15 text-red-700 dark:text-red-300",
  answered: "border-primary bg-accent text-accent-foreground",
};

const ignoreWide = () => {};

function Message({ children }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export default function PracticeSession() {
  const [params] = useSearchParams();
  const { user, board, isPro, profile } = useAuth();
  const yearScope = useYear9Scope(profile);
  const vertical = profile?.practice_layout === "vertical";
  const freeTopics = useFreeTopics(board);
  const pilot = usePilot();
  const resume = params.get("resume") === "1";

  const mode = params.get("mode") || "classified";
  const topicKey = parseTopicIds(params).join(",");
  const topicIds = useMemo(() => (topicKey ? topicKey.split(",").map(Number) : []), [topicKey]);
  const shuffle = params.get("shuffle") === "1";
  const limit = limitFromParam(params.get("limit"));
  const paper = params.get("paper");
  const yearRange = params.get("years") || params.get("yearRange") || "recent";
  const year = params.get("year");
  const sessionParam = params.get("session");
  const variant = params.get("variant");
  // Paper 6: a session of one (or more) practical skills instead of one or more chapters.
  const typeKeys = parseTypeKeys(params.get("types"));

  const styleParam = params.get("style");
  const style =
    styleParam === "exam" || styleParam === "tutor" ? styleParam : mode === "past" ? "exam" : "tutor";
  const exam = style === "exam";
  const minutes = mode === "past" ? EXAM_MINUTES[paper] ?? null : null;
  const duration = minutes ? minutes * 60 : null;

  const [questions, setQuestions] = useState(null);
  const [error, setError] = useState(false);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState({});
  const [bookmarks, setBookmarks] = useState(() => new Set());
  const [finished, setFinished] = useState(false);
  const [chapters, setChapters] = useState(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [resumeTitle, setResumeTitle] = useState(null);
  const [resumeMissing, setResumeMissing] = useState(false);

  const [drafts, setDrafts] = useState({});
  const draftsRef = useRef({});
  draftsRef.current = drafts;

  // ---------- what Dodo sees of this session ----------
  // Every answer the card records is also published to the header: a hop for a right one, a head
  // tilt for a wrong or partly right one, and a dance on the fifth right answer in a row. The count
  // is per session and resets on any answer that is not right.
  const correctRun = useRef(0);
  const handleAnswered = useCallback((id, result) => {
    setResults((r) => ({ ...r, [id]: result }));
    if (result === "correct") {
      correctRun.current += 1;
      mascotSignal("correct", { run: correctRun.current });
    } else {
      correctRun.current = 0;
      mascotSignal("wrong", { result });
    }
  }, []);
  const patchDraft = useCallback(
    (id, patch) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } })),
    []
  );

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [savingExit, setSavingExit] = useState(false);
  const navigate = useNavigate();
  const [usedSeconds, setUsedSeconds] = useState(0);
  const [examElapsed, setExamElapsed] = useState(0);
  const [examError, setExamError] = useState("");
  const startRef = useRef(null);
  const navRef = useRef(null);

  useEffect(() => {
    const row = navRef.current;
    const el = row?.querySelector('[aria-current="true"]');
    if (!row || !el) return;
    const left = el.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft - (row.clientWidth - el.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [index]);
  const endedRef = useRef(false);

  const paramKey = params.toString();
  const trackKey = cambridgeTrack(profile, board);
  const everyVisible = visiblePapers(profile, board, "");
  useEffect(() => {
    if (!board) return;
    if (yearScope.pending) return;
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
      if (resume) {
        const saved = await loadSession(user?.id, board);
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
        const ordered = saved.questionIds.map((id) => byId.get(id)).filter(Boolean);
        if (ordered.length === 0) {
          void clearSession(user?.id);
          setResumeMissing(true);
          return setQuestions([]);
        }
        const keep = new Set(ordered.map((q) => q.id));
        const only = (obj) => Object.fromEntries(Object.entries(obj).filter(([id]) => keep.has(id)));
        setResults(only(saved.answers));
        setDrafts(only(saved.drafts));
        setIndex(Math.min(Math.max(saved.currentIndex, 0), ordered.length - 1));
        setResumeTitle(saved.sessionTitle);
        // A timed paper picks the clock up where it stopped, not from zero.
        if (saved.style === "exam" && saved.secondsUsed) {
          setExamElapsed(saved.secondsUsed);
          startRef.current = Date.now() - saved.secondsUsed * 1000;
        }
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

      if (mode === "wrong") {
        const { data: attempts, error: attemptsError } = await supabase
          .from("user_answers")
          .select("question_id, is_correct, marks_awarded, attempted_at, question:questions(board, max_marks)")
          .order("attempted_at", { ascending: false })
          .limit(2000);
        if (cancelled) return;
        if (attemptsError) return setError(true);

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

      const values = visiblePapers(profile, board, paper);
      if (values && values.length === 0) return setQuestions([]);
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
        if (topicIds.length === 0 && typeKeys.length === 0) return setQuestions([]);
        q = applyPaperFilter(q, values);
        q = applyYearRangeFilter(q, yearRange);
        if (typeKeys.length > 0) {
          // Paper 6: every question of the practical skill the student tapped. The skill is read from
          // options->>'question_type', so a row belongs to exactly one skill - its primary type.
          q = q.or(typesFilter(typeKeys));
          q = q.order("year", { ascending: false }).order("question_number", { ascending: true });
        } else {
          q = q.in("topic_id", topicIds);
          q = q
            .order("topic_id", { ascending: true })
            .order("year", { ascending: false })
            .order("question_number", { ascending: true });
        }
      }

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

  // A Paper 6 question can lean on another row of the same paper ("the data in your graph"). When
  // that row is not in this session, it is fetched once so the question can show it rather than
  // leave the stem pointing at something the student cannot see. A whole past paper needs nothing:
  // every row of the paper is already in the set, so nothing is missing.
  const missingCodes = useMemo(() => missingPrerequisites(questions ?? []), [questions]);
  const missingKey = missingCodes.join(",");
  const [prerequisites, setPrerequisites] = useState({});

  useEffect(() => {
    if (!board || !missingKey) {
      setPrerequisites({});
      return;
    }
    let cancelled = false;
    supabase
      .from("questions")
      .select("id, source_code, question_number, sub_label, stem, shared_stem, stem_image_urls, paper, format")
      .eq("board", board)
      .in("source_code", missingKey.split(","))
      .then(({ data }) => {
        // Keyed by the question that leans on it, because that is what the card is rendered against.
        if (!cancelled) setPrerequisites(prerequisiteRowsFor(questions ?? [], data ?? []));
      });
    return () => {
      cancelled = true;
    };
  }, [board, missingKey]);

  const topicTitle =
    !chapters || chapters.length === 0
      ? ""
      : chapters.length === 1
        ? chapters[0].title
        : `${chapters.length} chapters mixed`;
  const topicSubtitle =
    chapters && chapters.length > 1 ? `Chapters ${chapters.map((c) => c.chapter_number).join(", ")}` : "";

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    supabase
      .from("bookmarks")
      .select("question_id")
      .then(({ data }) => setBookmarks(new Set((data ?? []).map((b) => b.question_id))));
  }, [userId]);

  useEffect(() => {
    if (!vertical) window.scrollTo({ top: 0 });
  }, [index, vertical]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [finished, submitted]);

  // Scroll a question to just below the sticky header. block:"start" put its top edge at the top of the
  // window, which is under the header, so the first thing a student saw after a jump was a clipped card.
  const scrollQuestionUnderHeader = useCallback((i, behavior = "smooth") => {
    const el = document.getElementById(`question-${i}`);
    if (!el) return;
    const header = document.querySelector("header");
    const headerH = header ? header.getBoundingClientRect().height : 65;
    const top = el.getBoundingClientRect().top + window.scrollY - headerH - 12;
    window.scrollTo({ top: Math.max(0, top), behavior });
  }, []);

  const scrollToQuestion = useCallback(
    (i) => {
      setIndex(i);
      scrollQuestionUnderHeader(i);
    },
    [scrollQuestionUnderHeader]
  );

  const resumedAt = useRef(null);
  useEffect(() => {
    if (resumeTitle !== null && vertical && questions?.length) resumedAt.current = index;
    if (resumedAt.current && questions?.length) {
      const target = resumedAt.current;
      resumedAt.current = null;
      requestAnimationFrame(() => scrollQuestionUnderHeader(target, "auto"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeTitle, questions]);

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

  // A long session gets a yawn and an offer of a break. Timed exams are left alone: a break in the
  // middle of a timed paper is not advice, it is lost marks.
  useEffect(() => {
    if (exam) return undefined;
    const opened = Date.now();
    let nextAt = MASCOT_BREAK_MINUTES * 60000;
    const t = setInterval(() => {
      const elapsed = Date.now() - opened;
      if (elapsed < nextAt) return;
      mascotSignal("break", { minutes: Math.round(elapsed / 60000) });
      nextAt = elapsed + MASCOT_BREAK_EVERY * 60000;
    }, 30000);
    return () => clearInterval(t);
  }, [exam]);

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
      if ((q.format === "mcq" || q.format === "mcq_table") && d?.selected) {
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
      } else if (q.format === "tick_table" && hasAnyTick(d?.tickTableSelected)) {
        const graded = gradeTickTable(q, d.tickTableSelected);
        nextResults[q.id] = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
        rows.push({
          user_id: userId,
          question_id: q.id,
          answer_text: JSON.stringify(d.tickTableSelected),
          is_correct: graded.isCorrect,
          marks_awarded: graded.score,
          marking_status: "auto_marked",
          time_spent_seconds: perQuestion,
        });
      } else if (q.format === "matching" && hasAnyLink(d?.matchingPairs)) {
        const graded = gradeMatching(q, d.matchingPairs);
        nextResults[q.id] = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
        rows.push({
          user_id: userId,
          question_id: q.id,
          answer_text: JSON.stringify(d.matchingPairs),
          is_correct: graded.isCorrect,
          marks_awarded: graded.score,
          marking_status: "auto_marked",
          time_spent_seconds: perQuestion,
        });
      } else if (q.format === "label_diagram" && hasAnyLabelEntry(d?.labelAnswers)) {
        const graded = gradeLabelDiagram(q, d.labelAnswers);
        nextResults[q.id] = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
        rows.push({
          user_id: userId,
          question_id: q.id,
          answer_text: JSON.stringify(d.labelAnswers),
          is_correct: graded.isCorrect,
          marks_awarded: graded.score,
          marking_status: "auto_marked",
          time_spent_seconds: perQuestion,
        });
      } else if (q.format === "complete_table" && hasAnyTableEntry(d?.completeTableAnswers)) {
        const graded = gradeCompleteTable(q, d.completeTableAnswers);
        nextResults[q.id] = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
        rows.push({
          user_id: userId,
          question_id: q.id,
          answer_text: JSON.stringify(d.completeTableAnswers),
          is_correct: graded.isCorrect,
          marks_awarded: graded.score,
          marking_status: "auto_marked",
          time_spent_seconds: perQuestion,
        });
      } else if (q.format === "distinct_answers" && hasAnyDistinctEntry(d?.distinctAnswers)) {
        const graded = gradeDistinctAnswers(q, d.distinctAnswers);
        nextResults[q.id] = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
        rows.push({
          user_id: userId,
          question_id: q.id,
          answer_text: JSON.stringify(d.distinctAnswers),
          is_correct: graded.isCorrect,
          marks_awarded: graded.score,
          marking_status: "auto_marked",
          time_spent_seconds: perQuestion,
        });
      } else if (q.format === "numeric" && hasAnyNumericEntry(d?.numericAnswer)) {
        const graded = gradeNumericAnswer(q, d.numericAnswer);
        nextResults[q.id] = graded.answerComplete ? "correct" : graded.score > 0 ? "partial" : "wrong";
        rows.push({
          user_id: userId,
          question_id: q.id,
          answer_text: JSON.stringify(d.numericAnswer),
          is_correct: graded.isCorrect,
          marks_awarded: graded.score,
          marking_status: "auto_marked",
          time_spent_seconds: perQuestion,
        });
      } else if (q.format === "comparison" && hasAnyComparisonEntry(d?.comparisonAnswers)) {
        const graded = gradeComparison(q, d.comparisonAnswers);
        nextResults[q.id] = graded.isCorrect ? "correct" : graded.score > 0 ? "partial" : "wrong";
        rows.push({
          user_id: userId,
          question_id: q.id,
          answer_text: JSON.stringify(d.comparisonAnswers),
          is_correct: graded.isCorrect,
          marks_awarded: graded.score,
          marking_status: "auto_marked",
          time_spent_seconds: perQuestion,
        });
      }
    }

    setUsedSeconds(used);
    setResults(nextResults);
    setIndex(0);
    setSubmitted(true);
    setSubmitting(false);

    if (rows.length) {
      const { data, error } = await supabase
        .from("user_answers")
        .insert(rows)
        .select("id, question_id");
      if (error) {
        setExamError("Your auto-marked answers couldn't be saved. Check your connection.");
      } else {
        data.forEach((row) => patchDraft(row.question_id, { answerId: row.id }));
      }
    }
  }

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
    setBookmarks(flip);

    const { error } = has
      ? await supabase.from("bookmarks").delete().eq("user_id", userId).eq("question_id", questionId)
      : await supabase.from("bookmarks").insert({ user_id: userId, question_id: questionId });
    if (error) setBookmarks(flip);
  }

  const title = resumeTitle
    ? resumeTitle
    : mode === "bookmarks"
      ? "My bookmarks"
      : mode === "wrong"
        ? "My wrong answers"
        : mode === "past"
          ? `${paperShort(paper)} · ${sessionLabel(sessionParam)} ${year}${variant ? ` · Variant ${variant}` : ""}`
          : typeKeys.length > 0
            ? typesTitle(typeKeys)
            : topicTitle || "Classified practice";

  // ---- Keeping the session: this browser at once, the server a moment later ---------------------
  //
  // The session a student leaves is the one they can come back to, on this device or another. It is
  // written when they answer, when they type, and when they walk out through Save & exit; a paper
  // they are halfway through in exam mode is kept too, with the clock where they stopped it.

  const sessionNow = useCallback(() => {
    if (!userId || !board || !questions?.length) return null;
    const answered = Object.keys(results).length;
    if (finished || (exam && submitted)) return null; // nothing left to continue
    if (answered >= questions.length) return null;
    const typing = Object.keys(drafts).length > 0;
    if (answered === 0 && !typing) return null; // nothing to keep yet
    const firstOpen = questions.findIndex((q) => !results[q.id]);
    return {
      sessionTitle: title,
      questionIds: questions.map((q) => q.id),
      currentIndex: vertical ? Math.max(0, firstOpen) : index,
      answers: results,
      drafts,
      mode,
      style,
      board,
      secondsUsed: exam ? examElapsed : null,
      updatedAt: Date.now(),
    };
  }, [
    userId,
    board,
    questions,
    results,
    drafts,
    finished,
    index,
    title,
    mode,
    style,
    vertical,
    exam,
    examElapsed,
    submitted,
  ]);

  const sessionRef = useRef(null);
  const saveTimer = useRef(null);

  useEffect(() => {
    const session = sessionNow();
    sessionRef.current = session;

    if (!session) {
      const done =
        Boolean(questions?.length) &&
        (finished || (exam && submitted) || Object.keys(results).length >= questions.length);
      if (done) {
        endedRef.current = true;
        void clearSession(userId);
      }
      return;
    }

    // Typing is saved on a short delay so a keystroke is not a request; leaving flushes it at once.
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void saveSession(userId, session), 1200);
    return () => clearTimeout(saveTimer.current);
  }, [sessionNow, userId, questions, results, finished]);

  // A closed tab or a locked phone still keeps the session: the browser tells us on the way out.
  useEffect(() => {
    const flush = () => {
      if (sessionRef.current && userId) void saveSession(userId, sessionRef.current);
    };
    const onHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHidden);
      flush();
    };
  }, [userId]);

  // Leaving on purpose: save what is on screen now, wait for it, then go.
  async function saveAndExit() {
    const session = sessionNow();
    if (!session || !userId) {
      navigate("/dashboard", {
        state: { notice: "Nothing to keep yet. Answer a question or type an answer and it will be here when you come back." },
      });
      return;
    }
    setSavingExit(true);
    const where = await saveSession(userId, session);
    setSavingExit(false);
    navigate("/dashboard", {
      state: {
        notice:
          where === "none"
            ? "We could not keep this session. Stay on this page if you want to carry on."
            : "Your place is saved. Open Continue where you left off to pick this session up, on this device or another.",
      },
    });
  }

  // تجميع الأسئلة المتتالية اللي ليها نفس group_id عشان تظهر جوه حاضنة واحدة في الوضع العمودي
  const verticalBlocks = useMemo(() => {
    if (!questions?.length) return [];
    const blocks = [];
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const prev = blocks[blocks.length - 1];
      if (q.group_id && prev?.groupId === q.group_id) {
        prev.items.push(q);
      } else {
        blocks.push({ groupId: q.group_id || null, startIndex: i, items: [q] });
      }
    }
    return blocks;
  }, [questions]);

  // The exit control only means something once there is a session on screen to come back to.
  const canExit = Boolean(questions?.length) && !finished && !(exam && submitted);

  const header = (
    <div className="mb-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/practice"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Back to practice
        </Link>
        {/* Leaving without losing the place: the same control sits here and in the exam bar. */}
        {canExit && (
          <button
            type="button"
            onClick={saveAndExit}
            disabled={savingExit}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border/60 px-3 text-sm font-medium transition hover:bg-muted disabled:opacity-60"
          >
            <LogOut className="size-4" />
            {savingExit ? "Saving…" : "Save & exit"}
          </button>
        )}
      </div>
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
      {mode === "classified" && typeKeys.length > 0 && (
        <p className="mt-1 text-sm text-muted-foreground">
          {paperShort(paper) || "Paper 6"} · {typesSubtitle(typeKeys) || "practical skill"}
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
            {pilot
              ? `${freeNote(freeTopics, "free to try")} Message us on WhatsApp and we will set up your account.`.trim()
              : `${freeNote(freeTopics, "free to try")} Upgrade to unlock everything for your exam board.`.trim()}
          </p>
          {pilot ? (
            <PilotCard className="mt-6 border-0 bg-transparent p-0" note="We will activate it for you." />
          ) : (
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="mt-6 inline-flex h-11 items-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              Upgrade to Pasty Pro
            </button>
          )}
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
              : typeKeys.length > 0
                ? "No questions for this skill in these years yet. Try another skill, or switch Years to all."
                : "No questions found for these filters. Try another topic, paper or year."}
        </Message>
      </>
    );
  }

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
    if (q.format === "mcq" || q.format === "mcq_table") return Boolean(d?.selected);
    if (q.format === "tick_table") return hasAnyTick(d?.tickTableSelected);
    if (q.format === "matching") return hasAnyLink(d?.matchingPairs);
    if (q.format === "complete_table") return hasAnyTableEntry(d?.completeTableAnswers);
    if (q.format === "label_diagram") return hasAnyLabelEntry(d?.labelAnswers);
    if (q.format === "distinct_answers") return hasAnyDistinctEntry(d?.distinctAnswers);
    if (q.format === "numeric") return hasAnyNumericEntry(d?.numericAnswer);
    if (q.format === "comparison") return hasAnyComparisonEntry(d?.comparisonAnswers);
    return Boolean(d?.text?.trim());
  };
  const answeredCount =
    exam && !submitted ? questions.filter(isAnswered).length : Object.keys(results).length;
  const unanswered = questions.length - questions.filter(isAnswered).length;

  let score = 0;
  let maxScore = 0;
  let waitingToMark = 0;
  if (review) {
    for (const q of questions) {
      maxScore += q.max_marks;
      const d = drafts[q.id];
      if (q.format === "mcq" || q.format === "mcq_table") {
        if (d?.selected && d.selected === q.correct_option) score += q.max_marks;
      } else if (q.format === "tick_table") {
        if (hasAnyTick(d?.tickTableSelected)) {
          score += gradeTickTable(q, d.tickTableSelected).score;
        }
      } else if (q.format === "matching") {
        if (hasAnyLink(d?.matchingPairs)) {
          score += gradeMatching(q, d.matchingPairs).score;
        }
      } else if (q.format === "label_diagram") {
        if (hasAnyLabelEntry(d?.labelAnswers)) {
          score += gradeLabelDiagram(q, d.labelAnswers).score;
        }
      } else if (q.format === "complete_table") {
        if (hasAnyTableEntry(d?.completeTableAnswers)) {
          score += gradeCompleteTable(q, d.completeTableAnswers).score;
        }
      } else if (q.format === "distinct_answers") {
        if (hasAnyDistinctEntry(d?.distinctAnswers)) {
          score += gradeDistinctAnswers(q, d.distinctAnswers).score;
        }
      } else if (q.format === "numeric") {
        if (hasAnyNumericEntry(d?.numericAnswer)) {
          score += gradeNumericAnswer(q, d.numericAnswer).score;
        }
      } else if (q.format === "comparison") {
        if (hasAnyComparisonEntry(d?.comparisonAnswers)) {
          score += gradeComparison(q, d.comparisonAnswers).score;
        }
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

  const d = drafts[question.id] ?? {};
  const confirming =
    !exam &&
    question.format !== "mcq" &&
    question.format !== "mcq_table" &&
    question.format !== "tick_table" &&
    question.format !== "matching" &&
    question.format !== "complete_table" &&
    question.format !== "label_diagram" &&
    question.format !== "distinct_answers" &&
    question.format !== "numeric" &&
    question.format !== "comparison" &&
    pointsOf(question).length > 0 &&
    Boolean(d.revealed) &&
    d.selfMarks == null;
  const navButton = exam && !submitted ? navOutline : confirming ? navOutline : navPrimary;
  const narrow = "mx-auto w-full max-w-3xl";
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

      {exam && !submitted && (
        <div className="sticky top-[var(--header-h)] z-30 -mx-4 mb-5 border-b border-border/60 bg-background/90 px-4 py-2.5 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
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
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={saveAndExit}
                disabled={savingExit}
                aria-label="Save and exit"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-border/60 px-3 text-sm font-medium transition hover:bg-muted disabled:opacity-60"
              >
                <LogOut className="size-4" />
                <span className="hidden sm:inline">{savingExit ? "Saving…" : "Save & exit"}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                disabled={submitting}
                className={cx(navPrimary, "h-10 px-4 disabled:opacity-60")}
              >
                <ClipboardCheck className="size-4" /> Submit Paper
              </button>
            </div>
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
                ? `${SESSION_REVIEW_VIDEO_NOTE} ${waitingToMark} written ${
                    waitingToMark === 1 ? "answer is" : "answers are"
                  } waiting for you to self-mark, and your score updates as you do.`
                : SESSION_REVIEW_VIDEO_NOTE}
            </p>
            {examError && <p className="mt-3 text-xs text-destructive">{examError}</p>}
          </div>
        )}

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
          <div className="space-y-8">
            {verticalBlocks.map((block) =>
              block.groupId && block.items.length > 1 ? (
                <QuestionGroupContainer
                  key={`${block.groupId}-${block.startIndex}`}
                  questions={block.items}
                  startIndex={block.startIndex}
                  examRunning={examRunning}
                  renderPart={(q, idx, groupProps) => (
                    <div key={q.id} id={`question-${idx}`} className="scroll-mt-[calc(var(--header-h)+3.5rem)]">
                      <QuestionCard
                        question={q}
                        userId={userId}
                        mode={cardMode}
                        draft={drafts[q.id] ?? {}}
                        onDraft={(patch) => patchDraft(q.id, patch)}
                        bookmarked={bookmarks.has(q.id)}
                        prerequisite={prerequisites[q.source_code] ?? null}
                        onToggleBookmark={toggleBookmark}
                        onAnswered={handleAnswered}
                        isLast={idx === questions.length - 1}
                        onWide={ignoreWide}
                        onNext={() => {
                          if (idx < questions.length - 1) scrollToQuestion(idx + 1);
                          else if (!exam) setFinished(true);
                        }}
                        {...groupProps}
                      />
                    </div>
                  )}
                />
              ) : (
                block.items.map((q, offset) => {
                  const idx = block.startIndex + offset;
                  return (
                    <div key={q.id} id={`question-${idx}`} className="scroll-mt-[calc(var(--header-h)+1rem)]">
                      <p className="mx-auto mb-3 max-w-3xl text-sm font-medium text-muted-foreground">
                        Question {idx + 1} of {questions.length}
                      </p>
                      <QuestionCard
                        question={q}
                        userId={userId}
                        mode={cardMode}
                        draft={drafts[q.id] ?? {}}
                        onDraft={(patch) => patchDraft(q.id, patch)}
                        bookmarked={bookmarks.has(q.id)}
                        prerequisite={prerequisites[q.source_code] ?? null}
                        onToggleBookmark={toggleBookmark}
                        onAnswered={handleAnswered}
                        isLast={idx === questions.length - 1}
                        onWide={ignoreWide}
                        onNext={() => {
                          if (idx < questions.length - 1) scrollToQuestion(idx + 1);
                          else if (!exam) setFinished(true);
                        }}
                      />
                    </div>
                  );
                })
              )
            )}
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
              prerequisite={prerequisites[question.source_code] ?? null}
              onToggleBookmark={toggleBookmark}
              onAnswered={handleAnswered}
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