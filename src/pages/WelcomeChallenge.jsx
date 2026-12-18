import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, LoaderCircle, RotateCcw, Timer, WifiOff } from "lucide-react";

import DodoSays from "../components/DodoSays";
import QuestionCard from "../components/QuestionCard";
import QuestionSkeleton from "../components/QuestionSkeleton";
import { useAuth } from "../lib/auth";
import { CHALLENGE_MINUTES, CHALLENGE_SIZE, markChallengeSkipped } from "../lib/challenge";
import { useParentInvite } from "../lib/parentInvite";
import { normalizeOptions, visiblePapers } from "../lib/practice";
import { MAX_FETCH, shuffled } from "../lib/questionSet";
import { supabase } from "../lib/supabase";
import { studentQuestionFilter } from "../lib/questionGuard";
import { useYear9Scope } from "../lib/useCorePapers";
import { useStudentStats } from "../lib/useStudentStats";
import { cx } from "../lib/utils";

// The 5-minute welcome challenge. A student lands here after signing up or logging in (until it is done or skipped).
//  - 5 or more answers already (e.g. saved from guest practice): straight to the results step.
//  - otherwise 5 multiple-choice questions from the student's own board (the database only returns the topics the
//    student may open), preferring questions not answered yet. Answers are saved by QuestionCard like normal practice.
// The 5-minute timer is only a display: nothing is ever cut off.

const primaryButton =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground";
const noop = () => {};

// What she promised on the signup screen, said again where it is about to be kept.
export const DODO_CHALLENGE_LINE =
  "Five questions, then I will tell you what to revise.";

function isPlayable(q) {
  const options = normalizeOptions(q.options);
  const hasBody = Boolean(q.stem?.trim()) || (Array.isArray(q.stem_image_urls) && q.stem_image_urls.length > 0);
  return hasBody && options.length >= 2 && options.some((o) => o.key === q.correct_option);
}

function SoftTimer() {
  const [left, setLeft] = useState(CHALLENGE_MINUTES * 60);
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums" aria-label="Soft timer, not enforced">
      <Timer className="size-4" /> {mm}:{ss}
    </span>
  );
}

function Notice({ icon: Icon, title, children, actions }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border/60 bg-card p-6 text-center sm:p-8">
      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <Icon className="size-6" />
      </span>
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{children}</p>
      <div className="mt-6 flex flex-col gap-2">{actions}</div>
    </div>
  );
}

export default function WelcomeChallenge() {
  const { user, profile, board, guestSettled, patchProfile } = useAuth();
  const navigate = useNavigate();
  const { openInvite } = useParentInvite();
  const stats = useStudentStats();
  const yearScope = useYear9Scope(profile); // kept for the pending check below (always settled now)
  const visible = visiblePapers(profile, board, ""); // the papers this student may see (null = all)

  const [phase, setPhase] = useState("loading"); // loading | error | run | results
  const [attempt, setAttempt] = useState(0);
  const [questions, setQuestions] = useState([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState({}); // question id -> option chosen
  const [drafts, setDrafts] = useState({});
  const [bookmarks, setBookmarks] = useState(() => new Set());
  const [wide, setWide] = useState(false);
  const [result, setResult] = useState(null); // { correct, total, accuracy, challenge }
  const decided = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const firstName = (profile?.full_name ?? "").trim().split(/\s+/)[0];

  // Mark the challenge complete (best effort: a failure never blocks the student)
  const complete = useCallback(async () => {
    if (profile?.has_completed_challenge) return;
    const { error } = await supabase.rpc("complete_challenge");
    if (!error) patchProfile({ has_completed_challenge: true });
  }, [profile?.has_completed_challenge, patchProfile]);

  // Decide once what to show, when everything needed is known
  useEffect(() => {
    if (decided.current) return;
    if (!user || !profile || !board || !guestSettled || stats.loading || yearScope.pending) return;
    if (stats.error || !stats.data) {
      setPhase("error");
      return;
    }
    decided.current = true;
    const { answers, stats: s } = stats.data;

    // Already 5+ answers: straight to the results
    if (s.attempts >= CHALLENGE_SIZE) {
      const correct = answers.filter((a) => a.is_correct).length;
      setResult({ correct, total: s.attempts, accuracy: s.accuracy ?? 0, challenge: null });
      setPhase("results");
      complete();
      return;
    }

    setPhase("loading");
    (async () => {
      const { data, error } = await studentQuestionFilter(
        supabase
          .from("questions")
          .select("*, topic:topics(chapter_number, title)")
          .eq("board", board)
          .eq("format", "mcq")
          .eq("is_published", true)
          .limit(MAX_FETCH)
      );
      if (!mounted.current) return;
      if (error) return setPhase("error");
      const playable = (data ?? []).filter(isPlayable).filter((q) => !visible || visible.includes(q.paper));
      if (playable.length === 0) {
        // Nothing to ask yet: do NOT mark the challenge complete
        navigate("/dashboard", { replace: true, state: { notice: "The challenge questions are still being added. We'll offer it again soon. · أسئلة التحدي لسه بتتضاف." } });
        return;
      }
      const seen = new Set(answers.map((a) => a.question_id));
      const fresh = shuffled(playable.filter((q) => !seen.has(q.id)));
      const old = shuffled(playable.filter((q) => seen.has(q.id)));
      setQuestions([...fresh, ...old].slice(0, CHALLENGE_SIZE));
      setPhase("run");
    })().catch(() => mounted.current && setPhase("error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, profile?.id, profile?.school_year, board, guestSettled, stats.loading, stats.error, attempt, yearScope.pending]);

  const answeredCount = Object.keys(picked).length;
  const total = questions.length;
  const question = questions[Math.min(index, total - 1)];
  const isLast = index >= total - 1;

  const patchDraft = useCallback((id, patch) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } })), []);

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
      ? await supabase.from("bookmarks").delete().eq("user_id", user.id).eq("question_id", questionId)
      : await supabase.from("bookmarks").insert({ user_id: user.id, question_id: questionId });
    if (error) setBookmarks(flip);
  }

  function finish() {
    const correct = questions.filter((q) => picked[q.id] === q.correct_option).length;
    const answered = questions.filter((q) => picked[q.id] != null).length;
    setResult({
      correct,
      total,
      accuracy: answered ? Math.round((correct / answered) * 100) : 0,
      challenge: { score: correct, total },
    });
    setPhase("results");
    complete();
    window.scrollTo({ top: 0 });
  }

  function skip() {
    markChallengeSkipped();
    navigate("/dashboard", { replace: true });
  }

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index, phase]);

  const skipLink = useMemo(
    () => (
      <button type="button" onClick={skip} className={quietButton}>
        Skip to dashboard · تخطي
      </button>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  if (phase === "loading") return <QuestionSkeleton />;

  if (phase === "error") {
    return (
      <Notice
        icon={WifiOff}
        title="We couldn't load the challenge"
        actions={
          <>
            <button type="button" onClick={() => { decided.current = false; setPhase("loading"); setAttempt((n) => n + 1); }} className={primaryButton}>
              <RotateCcw className="size-4" /> Try again
            </button>
            {skipLink}
          </>
        }
      >
        Check your internet connection and try again.
      </Notice>
    );
  }

  if (phase === "results" && result) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-border/60 bg-card p-6 text-center sm:p-8">
        <p dir="rtl" lang="ar" className="text-lg font-semibold">
          أهلاً {firstName || "بيك"}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">Hi {firstName || "there"}, here is your result</p>
        <p className="mt-5 text-5xl font-semibold tracking-tight">
          {result.correct}
          <span className="text-muted-foreground"> / {result.total}</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{result.accuracy}% accuracy</p>

        <div className="mt-6 rounded-xl bg-muted/50 p-4">
          <p dir="rtl" lang="ar" className="font-medium leading-relaxed">
            Pasty جهّز لك خطة مذاكرة مخصوصة على حسب مستواك
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Pasty prepared a personalised study plan for you.</p>
        </div>

        <div className="mt-6 flex flex-col gap-2">
          <button type="button" onClick={() => openInvite(result.challenge)} className={primaryButton}>
            اطلب من والدك يشترك لك
          </button>
          <Link to="/dashboard" replace className={quietButton}>
            Continue to dashboard <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    );
  }

  if (phase !== "run" || !question) return <QuestionSkeleton />;

  return (
    <div className={cx("mx-auto w-full transition-[max-width] duration-300 motion-reduce:transition-none", wide ? "max-w-6xl" : "max-w-3xl")}>
      <div className="mx-auto mb-5 max-w-3xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">5-minute challenge</h1>
          <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <SoftTimer />
          </span>
        </div>
        {/* The promise she made at signup, kept: five questions, then she says what to revise. */}
        <DodoSays lines={[DODO_CHALLENGE_LINE]} />
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Question {index + 1} / {total}
          </span>
          {skipLink}
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={answeredCount}
          aria-label="Questions answered"
          className="h-1 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>
      </div>

      <QuestionCard
        key={question.id}
        question={question}
        userId={user.id}
        mode="tutor"
        draft={drafts[question.id] ?? {}}
        onDraft={(patch) => patchDraft(question.id, patch)}
        bookmarked={bookmarks.has(question.id)}
        onToggleBookmark={() => toggleBookmark(question.id)}
        onAnswered={(id, _result, selected) => setPicked((p) => (p[id] != null ? p : { ...p, [id]: selected }))}
        isLast={isLast}
        onWide={setWide}
        onNext={noop}
      />

      <div className="mx-auto mt-8 flex max-w-3xl items-center justify-end">
        {picked[question.id] != null ? (
          <button
            type="button"
            onClick={() => (isLast ? finish() : setIndex((i) => i + 1))}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90 sm:w-auto"
          >
            {isLast ? "See my results" : "Next question"} <ArrowRight className="size-4" />
          </button>
        ) : (
          <p className="text-sm text-muted-foreground">Choose an answer to continue.</p>
        )}
      </div>
    </div>
  );
}
