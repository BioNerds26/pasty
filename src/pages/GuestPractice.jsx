import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Hourglass, RotateCcw, WifiOff } from "lucide-react";

import QuestionCard from "../components/QuestionCard";
import QuestionSkeleton from "../components/QuestionSkeleton";
import { useAuth } from "../lib/auth";
import { GUEST_SET_SIZE, readGuest, writeGuest } from "../lib/guest";
import { BOARD_CONFIG, BOARDS, normalizeOptions } from "../lib/practice";
import { MAX_FETCH, shuffled } from "../lib/questionSet";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";

// Free practice for a visitor with no account (/try?board=cambridge_0610 or edexcel_4bi1).
// The database only lets guests read published questions of FREE topics, so everything fetched here is free content.
// Progress is kept on the device (src/lib/guest.js) and copied to the account when the visitor registers.

const primaryButton =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground";

const noop = () => {};

const isBoard = (value) => typeof value === "string" && Object.prototype.hasOwnProperty.call(BOARD_CONFIG, value);

// A question that can be shown without breaking: has options, and the correct one is among them
function isPlayable(q) {
  const options = normalizeOptions(q.options);
  const hasBody = Boolean(q.stem?.trim()) || (Array.isArray(q.stem_image_urls) && q.stem_image_urls.length > 0);
  return hasBody && options.length >= 2 && options.some((o) => o.key === q.correct_option);
}

// Up to GUEST_SET_SIZE different questions in random order, preferring ones the visitor has not seen yet
function pickSet(pool, seen = new Set()) {
  const fresh = shuffled(pool.filter((q) => !seen.has(q.id)));
  const old = shuffled(pool.filter((q) => seen.has(q.id)));
  return [...fresh, ...old].slice(0, GUEST_SET_SIZE).map((q) => q.id);
}

const signupLink = (board) => `/signup?board=${board}&from=guest`;

function BackToHome() {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
    >
      <ArrowLeft className="size-4" /> Back to home
    </Link>
  );
}

function Header({ board, children }) {
  return (
    <div className="mb-6">
      <BackToHome />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Free practice</h1>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          {BOARD_CONFIG[board].short}
        </span>
      </div>
      {children}
    </div>
  );
}

// A friendly full-page message with its own buttons (used for "no questions yet" and "could not load")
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

// Only shown if someone opens /try with no board in the link and nothing saved
function BoardPicker() {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border/60 bg-card p-6 text-center sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight">Practice for free · no account needed</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">Choose the exam board you sit.</p>
      <div className="mt-6 flex flex-col gap-3">
        {BOARDS.map((b) => (
          <Link key={b.value} to={`/try?board=${b.value}`} className={primaryButton}>
            {b.short}
          </Link>
        ))}
      </div>
      <div className="mt-3 flex justify-center">
        <Link to="/" className={quietButton}>
          Back to home
        </Link>
      </div>
    </div>
  );
}

function GuestSession({ board }) {
  const [status, setStatus] = useState("loading"); // loading | error | empty | ready
  const [attempt, setAttempt] = useState(0); // bumped by "Try again"
  const [pool, setPool] = useState([]); // every free multiple-choice question of this board
  const [session, setSession] = useState(null); // { startedAt, questionIds, answers, earlier }
  const [drafts, setDrafts] = useState({}); // question id -> what QuestionCard needs to show it answered
  const [index, setIndex] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const [wide, setWide] = useState(false);

  const patchDraft = useCallback(
    (id, patch) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } })),
    []
  );

  // Load the free questions, then resume the saved set or start a new one
  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    (async () => {
      try {
        const { data, error } = await supabase
          .from("questions")
          .select("*, topic:topics(chapter_number, title)")
          .eq("board", board)
          .eq("format", "mcq")
          .eq("is_published", true)
          .limit(MAX_FETCH);
        if (cancelled) return;
        if (error) return setStatus("error");

        const playable = (data ?? []).filter(isPlayable);
        if (playable.length === 0) return setStatus("empty");
        const known = new Set(playable.map((q) => q.id));

        // Same board saved earlier on this device: carry on where they stopped (questions that are gone drop out)
        const saved = readGuest();
        let next = null;
        if (saved && saved.board === board) {
          const ids = saved.questionIds.filter((id) => known.has(id));
          if (ids.length > 0) {
            const keep = new Set(ids);
            const first = new Map();
            for (const a of saved.answers) if (keep.has(a.questionId) && !first.has(a.questionId)) first.set(a.questionId, a);
            const dropped = saved.answers.filter((a) => first.get(a.questionId) !== a);
            next = {
              startedAt: saved.startedAt,
              questionIds: ids,
              answers: [...first.values()],
              earlier: [...saved.earlier, ...dropped],
            };
          }
        }
        if (!next) next = { startedAt: Date.now(), questionIds: pickSet(playable), answers: [], earlier: [] };

        const answered = new Set(next.answers.map((a) => a.questionId));
        const firstOpen = next.questionIds.findIndex((id) => !answered.has(id));
        setPool(playable);
        setSession(next);
        setDrafts(Object.fromEntries(next.answers.map((a) => [a.questionId, { selected: a.selected }])));
        setIndex(firstOpen === -1 ? 0 : firstOpen);
        setShowResults(firstOpen === -1);
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [board, attempt]);

  // Keep the progress on the device after every change (resume after a reload)
  useEffect(() => {
    if (status !== "ready" || !session) return;
    if (session.answers.length === 0 && session.earlier.length === 0) {
      // Opened the other board by mistake: do not wipe answers saved for the first board until this one has an answer
      const old = readGuest();
      if (old && old.board !== board && old.answers.length + old.earlier.length > 0) return;
    }
    writeGuest({ board, ...session });
  }, [status, session, board]);

  const byId = useMemo(() => new Map(pool.map((q) => [q.id, q])), [pool]);
  const questions = useMemo(
    () => (session ? session.questionIds.map((id) => byId.get(id)).filter(Boolean) : []),
    [session, byId]
  );
  const answerOf = useMemo(() => new Map((session?.answers ?? []).map((a) => [a.questionId, a])), [session]);

  const record = useCallback((questionId, selected) => {
    setSession((prev) => {
      if (!prev || prev.answers.some((a) => a.questionId === questionId)) return prev;
      return { ...prev, answers: [...prev.answers, { questionId, selected, at: Date.now() }] };
    });
  }, []);

  function startNewSet() {
    const used = new Set([
      ...session.earlier.map((a) => a.questionId),
      ...session.answers.map((a) => a.questionId),
      ...session.questionIds,
    ]);
    setSession({
      startedAt: Date.now(),
      questionIds: pickSet(pool, used),
      answers: [],
      earlier: [...session.earlier, ...session.answers], // keep the first set's answers so they are still saved at signup
    });
    setDrafts({});
    setIndex(0);
    setShowResults(false);
  }

  // Back to the top whenever the question or the screen changes
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index, showResults, status]);

  /* ---------------- screens ---------------- */

  if (status === "loading") {
    return (
      <>
        <div className="mx-auto max-w-3xl">
          <Header board={board} />
        </div>
        <QuestionSkeleton />
      </>
    );
  }

  if (status === "error") {
    return (
      <>
        <div className="mx-auto max-w-3xl">
          <Header board={board} />
        </div>
        <Notice
          icon={WifiOff}
          title="We couldn't load the questions"
          actions={
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className={primaryButton}>
              <RotateCcw className="size-4" /> Try again
            </button>
          }
        >
          Check your internet connection and try again.
        </Notice>
      </>
    );
  }

  if (status === "empty") {
    return (
      <>
        <div className="mx-auto max-w-3xl">
          <Header board={board} />
        </div>
        <Notice
          icon={Hourglass}
          title="Free questions are being added"
          actions={
            <>
              <Link to={signupLink(board)} className={primaryButton}>
                Create a free account
              </Link>
              <Link to="/" className={quietButton}>
                Back to home
              </Link>
            </>
          }
        >
          We're adding free {BOARD_CONFIG[board].short} questions right now. Create a free account so you're ready when they
          arrive.
        </Notice>
      </>
    );
  }

  const total = questions.length;

  // ---- results ----
  if (showResults) {
    const marks = questions.map((q) => {
      const a = answerOf.get(q.id);
      return a ? (a.selected === q.correct_option ? "correct" : "wrong") : "skipped";
    });
    const correct = marks.filter((m) => m === "correct").length;
    const wrong = marks.filter((m) => m === "wrong").length;
    const answered = correct + wrong;
    const accuracy = answered ? Math.round((correct / answered) * 100) : 0;
    const canGetNew = pool.length > total;

    return (
      <>
        <div className="mx-auto max-w-3xl">
          <Header board={board} />
        </div>
        <div className="mx-auto max-w-xl rounded-2xl border border-border/60 bg-card p-6 text-center sm:p-8">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Your result</p>
          <p className="mt-3 text-5xl font-semibold tracking-tight">
            {correct}
            <span className="text-muted-foreground"> / {total}</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{accuracy}% accuracy</p>

          <div
            role="img"
            aria-label={`${correct} correct and ${wrong} incorrect out of ${total} questions`}
            className="mt-5 flex flex-wrap justify-center gap-1.5"
          >
            {marks.map((m, i) => (
              <span
                key={questions[i].id}
                aria-hidden="true"
                title={`Question ${i + 1}: ${m === "correct" ? "correct" : m === "wrong" ? "incorrect" : "not answered"}`}
                className={cx(
                  "size-3.5 rounded-full",
                  m === "correct" ? "bg-emerald-500" : m === "wrong" ? "bg-red-500" : "bg-muted ring-1 ring-border"
                )}
              />
            ))}
          </div>

          <div className="mt-8 rounded-xl bg-muted/50 p-4">
            <p dir="rtl" lang="ar" className="text-base font-medium leading-relaxed">
              سجّل عشان تفتح باقي التوبيكس المجانية، الشرح، وخطة دراسة مناسبة ليك
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Register to unlock the other free topics, explanations and a personalised study plan.
            </p>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <Link to={signupLink(board)} className={primaryButton}>
              Create a free account
            </Link>
            <button type="button" onClick={startNewSet} className={quietButton}>
              {canGetNew ? `Try ${GUEST_SET_SIZE} new questions` : "Practice again"}
            </button>
          </div>
        </div>
      </>
    );
  }

  // ---- solving ----
  const question = questions[Math.min(index, total - 1)];
  const isLast = index >= total - 1;
  const answeredThis = answerOf.has(question.id);

  return (
    <>
      <div className="mx-auto max-w-3xl">
        <Header board={board}>
          <p className="mt-1 text-sm text-muted-foreground">No account needed. Your answers stay on this device.</p>
        </Header>
      </div>

      <div className={cx("mx-auto w-full transition-[max-width] duration-300 motion-reduce:transition-none", wide ? "max-w-6xl" : "max-w-3xl")}>
        <div className="mb-5 space-y-3">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              Question {index + 1} / {total}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={answerOf.size}
            aria-label="Questions answered"
            className="h-1 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${(answerOf.size / total) * 100}%` }}
            />
          </div>
        </div>

        <QuestionCard
          key={question.id}
          question={question}
          userId={null}
          guest
          mode="tutor"
          draft={drafts[question.id] ?? {}}
          onDraft={(patch) => patchDraft(question.id, patch)}
          bookmarked={false}
          onToggleBookmark={noop}
          onAnswered={(id, _result, selected) => record(id, selected)}
          isLast={isLast}
          onWide={setWide}
          onNext={noop}
        />

        <div className="mx-auto mt-8 flex max-w-3xl items-center justify-end">
          {answeredThis ? (
            <button
              type="button"
              onClick={() => (isLast ? setShowResults(true) : setIndex((i) => i + 1))}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90 sm:w-auto"
            >
              {isLast ? "See my results" : "Next question"} <ArrowRight className="size-4" />
            </button>
          ) : (
            <p className="text-sm text-muted-foreground">Choose an answer to continue.</p>
          )}
        </div>
      </div>
    </>
  );
}

export default function GuestPractice() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const paramBoard = params.get("board");
  const board = useMemo(() => (isBoard(paramBoard) ? paramBoard : readGuest()?.board ?? null), [paramBoard]);

  if (loading) return <QuestionSkeleton />;
  // Already have an account: use the normal practice area
  if (user) return <Navigate to="/practice" replace />;
  if (!board) return <BoardPicker />;
  return <GuestSession key={board} board={board} />;
}
