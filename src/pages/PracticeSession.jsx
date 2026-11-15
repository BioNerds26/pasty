import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Flag as FinishIcon, Lock } from "lucide-react";

import QuestionCard from "../components/QuestionCard";
import UpgradeModal from "../components/UpgradeModal";
import { latestMissedIds } from "../lib/analytics";
import { useAuth } from "../lib/auth";
import { FREE_TRIAL_CHAPTER } from "../lib/plan";
import { paperShort, sessionLabel } from "../lib/practice";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";

const CHIP_TONES = {
  correct: "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  partial: "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  wrong: "border-red-500 bg-red-500/15 text-red-700 dark:text-red-300",
};

function Message({ children }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export default function PracticeSession() {
  const [params] = useSearchParams();
  const { user, board, isPro } = useAuth(); // board = the student's locked exam board

  const mode = params.get("mode") || "classified";
  const topic = params.get("topic");
  const paper = params.get("paper");
  const year = params.get("year");
  const sessionParam = params.get("session");
  const variant = params.get("variant");

  const [questions, setQuestions] = useState(null);
  const [error, setError] = useState(false);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState({}); // question id -> correct | partial | wrong
  const [bookmarks, setBookmarks] = useState(() => new Set());
  const [finished, setFinished] = useState(false);
  const [topicTitle, setTopicTitle] = useState("");
  const [topicChapter, setTopicChapter] = useState(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  // Load the questions for the chosen filters
  const paramKey = params.toString();
  useEffect(() => {
    if (!board) return; // wait until the profile (and so the board) has loaded
    let cancelled = false;
    setQuestions(null);
    setError(false);
    setIndex(0);
    setResults({});
    setFinished(false);

    async function load() {
      if (mode === "bookmarks") {
        const { data, error } = await supabase
          .from("bookmarks")
          .select("created_at, question:questions(*)")
          .order("created_at", { ascending: false })
          .limit(200);
        if (cancelled) return;
        if (error) return setError(true);
        return setQuestions(data.map((b) => b.question).filter((q) => q && q.board === board));
      }

      // Questions whose latest attempt was not full marks
      if (mode === "wrong") {
        const { data: attempts, error: attemptsError } = await supabase
          .from("user_answers")
          .select("question_id, is_correct, marks_awarded, attempted_at")
          .order("attempted_at", { ascending: false })
          .limit(2000);
        if (cancelled) return;
        if (attemptsError) return setError(true);

        const ids = latestMissedIds(attempts).slice(0, 200);
        if (ids.length === 0) return setQuestions([]);

        const { data, error } = await supabase
          .from("questions")
          .select("*")
          .eq("board", board)
          .in("id", ids);
        if (cancelled) return;
        if (error) return setError(true);
        return setQuestions(data);
      }

      let q = supabase
        .from("questions")
        .select("*")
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
        q = q.eq("topic_id", Number(topic));
        if (paper) q = q.eq("paper", paper);
        q = q
          .order("year", { ascending: false })
          .order("question_number", { ascending: true });
      }

      const { data, error } = await q.limit(200);
      if (cancelled) return;
      if (error) return setError(true);
      setQuestions(data);
    }
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramKey, board]);

  // Topic name for the page title
  useEffect(() => {
    if (mode !== "classified" || !topic || !board) return;
    supabase
      .from("topics")
      .select("title, chapter_number")
      .eq("id", Number(topic))
      .eq("board", board)
      .maybeSingle()
      .then(({ data }) => {
        setTopicTitle(data?.title ?? "");
        setTopicChapter(data?.chapter_number ?? null);
      });
  }, [mode, topic, board]);

  // Which questions this student has bookmarked
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    supabase
      .from("bookmarks")
      .select("question_id")
      .then(({ data }) => setBookmarks(new Set((data ?? []).map((b) => b.question_id))));
  }, [userId]);

  // Jump to the top whenever the question changes
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index, finished]);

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

  const title =
    mode === "bookmarks"
      ? "My bookmarks"
      : mode === "wrong"
        ? "My wrong answers"
        : mode === "past"
          ? `${paperShort(paper)} · ${sessionLabel(sessionParam)} ${year}${variant ? ` · Variant ${variant}` : ""}`
          : topicTitle || "Classified practice";

  const header = (
    <div className="mb-6">
      <Link
        to="/practice"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to practice
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
    </div>
  );

  if (!board) {
    return (
      <>
        {header}
        <p className="py-16 text-center text-sm text-muted-foreground">Loading questions…</p>
      </>
    );
  }
  // Free plan: only the trial chapter. Past papers need Pro.
  const locked =
    !isPro &&
    (mode === "past" ||
      (mode === "classified" && topicChapter !== null && topicChapter !== FREE_TRIAL_CHAPTER));
  if (locked) {
    return (
      <>
        {header}
        <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            <Lock className="size-6" />
          </span>
          <h2 className="mt-4 text-lg font-semibold">
            {mode === "past" ? "Past papers are part of Pasty Pro" : "This chapter is part of Pasty Pro"}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Chapter {FREE_TRIAL_CHAPTER} is free to try. Upgrade to unlock everything for your exam board.
          </p>
          <button
            type="button"
            onClick={() => setUpgradeOpen(true)}
            className="mt-6 inline-flex h-11 items-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
          >
            Upgrade to Pasty Pro
          </button>
        </div>
        <UpgradeModal
          open={upgradeOpen}
          onClose={() => setUpgradeOpen(false)}
          reason={mode === "past" ? "Past papers are part of Pasty Pro." : `${topicTitle} is part of Pasty Pro.`}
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
        {header}
        <p className="py-16 text-center text-sm text-muted-foreground">Loading questions…</p>
      </>
    );
  }
  if (questions.length === 0) {
    return (
      <>
        {header}
        <Message>
          {mode === "bookmarks"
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
        <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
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
  const answeredCount = Object.keys(results).length;
  const isLast = index === questions.length - 1;

  return (
    <>
      {header}

      {/* progress + question navigator */}
      <div className="mb-5 space-y-3">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Question {index + 1} of {questions.length}
          </span>
          <span>
            {answeredCount} answered
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${(answeredCount / questions.length) * 100}%` }}
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {questions.map((q, i) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Go to question ${i + 1}`}
              aria-current={i === index}
              className={cx(
                "size-8 shrink-0 rounded-lg border text-xs font-medium transition",
                CHIP_TONES[results[q.id]] ?? "border-border bg-card text-muted-foreground hover:bg-muted",
                i === index && "ring-2 ring-primary"
              )}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>

      <QuestionCard
        key={question.id}
        question={question}
        userId={userId}
        bookmarked={bookmarks.has(question.id)}
        onToggleBookmark={toggleBookmark}
        onAnswered={(id, result) => setResults((r) => ({ ...r, [id]: result }))}
      />

      <div className="mt-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-medium transition hover:bg-muted disabled:opacity-40"
        >
          <ChevronLeft className="size-4" /> Previous
        </button>
        {isLast ? (
          <button
            type="button"
            onClick={() => setFinished(true)}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
          >
            Finish <FinishIcon className="size-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIndex((i) => i + 1)}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
          >
            Next <ChevronRight className="size-4" />
          </button>
        )}
      </div>
    </>
  );
}
