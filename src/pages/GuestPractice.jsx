import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Hourglass, RotateCcw, WifiOff } from "lucide-react";

import MissAnswer from "../components/MissAnswer";
import QuestionCard from "../components/QuestionCard";
import QuestionSkeleton from "../components/QuestionSkeleton";
import { useAuth } from "../lib/auth";
import { EQUATION_BALANCE, EQUATION_COMPLETE, EQUATION_WRITE, resolveQuestionKind } from "../lib/questionKind";
import { GUEST_FIRST_SET, GUEST_SET_SIZE, readGuest, writeGuest } from "../lib/guest";
import {
  GUEST_EQUATION_SIGNUP_AR,
  GUEST_EQUATION_SIGNUP_EN,
  GUEST_RESULTS_SIGNUP_AR,
  GUEST_RESULTS_SIGNUP_EN,
} from "../lib/copyClaims";
import { isAutoMarked, missesByChapter, statusFromMarks, summariseGuestSet } from "../lib/guestResult";
import { markSchemePlan } from "../lib/markScheme";
import { BOARD_CONFIG, VISIBLE_BOARDS, normalizeOptions, paperShort, sessionLabel } from "../lib/practice";
import { withOneRetry } from "../lib/retry";
import { MAX_FETCH, shuffled } from "../lib/questionSet";
import { supabase } from "../lib/supabase";
import { studentQuestionFilter } from "../lib/questionGuard";
import { cx } from "../lib/utils";

const primaryButton =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground";

const noop = () => {};

const isBoard = (value) => typeof value === "string" && Object.prototype.hasOwnProperty.call(BOARD_CONFIG, value);

// Supports MCQ, Table MCQ, and Theory questions
function isPlayable(q) {
  const hasBody = Boolean(q.stem?.trim()) || (Array.isArray(q.stem_image_urls) && q.stem_image_urls.length > 0);
  if (!hasBody) return false;
  if (q.format === "mcq") {
    const options = normalizeOptions(q.options);
    return options.length >= 2 && options.some((o) => o.key === q.correct_option);
  }
  if (q.format === "mcq_table") {
    let opts = q.options;
    if (typeof opts === "string") {
      try {
        opts = JSON.parse(opts);
      } catch {
        opts = {};
      }
    }
    const keys = ["A", "B", "C", "D"].filter((k) => Array.isArray(opts?.[k]) && opts[k].length > 0);
    return keys.length >= 2 && keys.includes(q.correct_option);
  }
  return true;
}

function pickSet(pool, seen = new Set()) {
  const fresh = shuffled(pool.filter((q) => !seen.has(q.id)));
  const old = shuffled(pool.filter((q) => seen.has(q.id)));
  return [...fresh, ...old].slice(0, GUEST_SET_SIZE).map((q) => q.id);
}

// The first set a visitor ever sees: the pinned five for that board, in the order they are listed,
// then topped up from the shuffle so a visitor is never shown four because one id went missing,
// was unpublished, or is not playable. A board with no pinned list falls through to pickSet.
function pickFirstSet(board, pool) {
  const pinned = GUEST_FIRST_SET?.[board];
  if (!Array.isArray(pinned) || pinned.length === 0) return pickSet(pool);
  const byId = new Map(pool.map((q) => [q.id, q]));
  const chosen = pinned.filter((id) => byId.has(id)).slice(0, GUEST_SET_SIZE);
  if (chosen.length < GUEST_SET_SIZE) {
    const taken = new Set(chosen);
    // A top-up question is marked by the app, never self-marked: the five are a diagnosis, and a written
    // answer that the visitor scores themselves would make the diagnosis theirs rather than the app's.
    const topUp = [...shuffled(pool.filter(isAutoMarked)), ...shuffled(pool.filter((q) => !isAutoMarked(q)))];
    for (const q of topUp) {
      if (chosen.length >= GUEST_SET_SIZE) break;
      if (taken.has(q.id)) continue;
      taken.add(q.id);
      chosen.push(q.id);
    }
  }
  return chosen;
}

const signupLink = (board) => `/signup?board=${board}&from=guest`;

// "Paper 2 · Feb/March 2019 · V2 · Q2" - the same words the question card wears above the stem, so a miss
// on the result screen can be recognised as the question the visitor just answered.
function questionLabel(question) {
  const parts = [];
  if (question?.paper) parts.push(paperShort(question.paper));
  const when = [question?.session ? sessionLabel(question.session) : "", question?.year ?? ""].filter(Boolean).join(" ");
  if (when) parts.push(`${when}${question?.variant ? ` · V${question.variant}` : ""}`);
  const number = question?.question_number;
  if (number) parts.push(`Q${number}${question?.sub_label ?? ""}`);
  return parts.join(" · ");
}

// What the mark scheme asked for, read the same way the question card reads it: the points when the row
// has them, the plain scheme text when it does not.
function MarkSchemePoints({ question }) {
  const points = markSchemePlan(question).points.filter((p) => String(p.text ?? "").trim());
  if (points.length > 0) {
    return (
      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed">
        {points.map((point) => (
          <li key={point.index} className="flex gap-2">
            <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/40" />
            <span>
              {point.text}
              {point.avp && <span className="text-muted-foreground"> (any valid point)</span>}
            </span>
          </li>
        ))}
      </ul>
    );
  }
  const text = String(question?.mark_scheme ?? "").trim();
  return (
    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">
      {text || "No mark scheme has been added to this question yet."}
    </p>
  );
}

// Where the marks went: the misses of the set, chapter by chapter, each with the scheme that says what it
// cost. This is the whole reason the five questions are worth answering, so it sits above the sign-up ask.
function WhereTheMarksWent({ questions, answers }) {
  const groups = missesByChapter(questions, answers);
  if (groups.length === 0) return null;
  return (
    <div className="mt-8 text-left">
      <h2 className="text-base font-semibold tracking-tight">Where the marks went</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        The ones you did not get fully right, and what the mark scheme wanted.
      </p>
      <div className="mt-4 space-y-6">
        {groups.map((group) => (
          <div key={group.chapterNumber ?? "none"}>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {group.chapterNumber ? `Chapter ${group.chapterNumber}` : "Not filed under a chapter"}
              {group.chapterTitle ? ` · ${group.chapterTitle}` : ""}
            </p>
            <ul className="mt-2 space-y-3">
              {group.misses.map(({ question, state, marks, max }) => (
                <li key={question.id} className="rounded-xl border border-border/60 bg-card p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium">{questionLabel(question)}</span>
                    <span
                      className={cx(
                        "shrink-0 text-sm font-semibold",
                        state === "partial" ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"
                      )}
                    >
                      {marks ?? 0} / {max}
                    </span>
                  </div>
                  {question.format !== "written" && <MissAnswer question={question} />}
                  {question.format === "written" && (
                    <details className="group mt-2">
                      <summary className="cursor-pointer text-sm font-medium text-primary underline-offset-4 hover:underline">
                        Mark scheme
                      </summary>
                      <MarkSchemePoints question={question} />
                    </details>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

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

function BoardPicker() {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border/60 bg-card p-6 text-center sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight">Practice for free · no account needed</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">Choose the exam board you sit.</p>
      <div className="mt-6 flex flex-col gap-3">
        {VISIBLE_BOARDS.map((b) => (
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
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const [pool, setPool] = useState([]);
  const [session, setSession] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [index, setIndex] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const [wide, setWide] = useState(false);

  const patchDraft = useCallback(
    (id, patch) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } })),
    []
  );

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    (async () => {
      try {
        // The same query as before, tried once more if the first attempt drops. A dropped
        // request comes back from supabase as an error result rather than a throw, so both
        // are retried; after two failures the error is returned and handled exactly as before.
        const { data, error } = await withOneRetry(
          async () => {
            const result = await studentQuestionFilter(supabase
              .from("questions")
              .select("*, topic:topics(chapter_number, title)")
              .eq("board", board)
              .eq("is_published", true)
              .limit(MAX_FETCH));
            if (result?.error) throw result.error;
            return result;
          },
          { onRetry: (e) => console.warn("guest practice: retrying the question load", e) }
        ).catch((e) => ({ data: null, error: e }));
        if (cancelled) return;
        if (error) return setStatus("error");

        const playable = (data ?? []).filter(isPlayable);
        if (playable.length === 0) return setStatus("empty");
        const known = new Set(playable.map((q) => q.id));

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
        if (!next) next = { startedAt: Date.now(), questionIds: pickFirstSet(board, playable), answers: [], earlier: [] };

        const answered = new Set(next.answers.map((a) => a.questionId));
        const firstOpen = next.questionIds.findIndex((id) => !answered.has(id));
        setPool(playable);
        setSession(next);
        setDrafts(Object.fromEntries(next.answers.map((a) => [a.questionId, { selected: a.selected ?? null }])));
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

  useEffect(() => {
    if (status !== "ready" || !session) return;
    if (session.answers.length === 0 && session.earlier.length === 0) {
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

  // How many of this set's answers are a typed equation. Those are the only ones that cannot be
  // re-marked on the account, so the result screen says so once, instead of staying silent.
  const equationAnswers = useMemo(() => {
    let count = 0;
    for (const id of answerOf.keys()) {
      const kind = resolveQuestionKind(byId.get(id));
      if (kind === EQUATION_COMPLETE || kind === EQUATION_BALANCE || kind === EQUATION_WRITE) count += 1;
    }
    return count;
  }, [answerOf, byId]);

  // What the visitor was awarded, not just whether the card looked happy: the result screen is marked in
  // marks, so every answer carries its own. An answer with no mark against it is not recorded at all.
  const record = useCallback((questionId, result, selected, scored) => {
    setSession((prev) => {
      if (!prev || prev.answers.some((a) => a.questionId === questionId)) return prev;
      const max = Number(scored?.max) > 0 ? Number(scored.max) : Math.max(1, Number(scored?.marks) || 0);
      const marks = Math.max(0, Math.min(Number(scored?.marks) || 0, max));
      const answer = { questionId, status: statusFromMarks(marks, max), marks, max, at: Date.now() };
      if (typeof selected === "string" && selected.length > 0 && selected.length <= 8) answer.selected = selected;
      return { ...prev, answers: [...prev.answers, answer] };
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
      earlier: [...session.earlier, ...session.answers],
    });
    setDrafts({});
    setIndex(0);
    setShowResults(false);
  }

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index, showResults, status]);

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

  if (showResults) {
    // Counted in questions: how many of the five were fully right. A partly right question is its own state -
    // it is not a win and not a zero - so the dots carry three of them while the headline stays honest.
    const result = summariseGuestSet(questions, session?.answers ?? []);
    const { correct, percent, counts } = result;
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
          <p className="mt-1 text-sm text-muted-foreground">{percent}% correct</p>

          <div
            role="img"
            aria-label={`${correct} of ${total} questions fully right. ${counts.partial} partly right, ${counts.wrong} incorrect and ${counts.skipped} not answered.`}
            className="mt-5 flex flex-wrap justify-center gap-1.5"
          >
            {result.rows.map((row, i) => (
              <span
                key={row.id ?? i}
                aria-hidden="true"
                title={
                  row.state === "skipped"
                    ? `Question ${i + 1}: not answered`
                    : `Question ${i + 1}: ${
                        row.state === "correct" ? "correct" : row.state === "partial" ? "partly right" : "incorrect"
                      }${row.marks === null ? "" : ` (${row.marks} / ${row.max} marks)`}`
                }
                className={cx(
                  "size-3.5 rounded-full",
                  row.state === "correct"
                    ? "bg-emerald-500"
                    : row.state === "partial"
                      ? "bg-amber-400"
                      : row.state === "wrong"
                        ? "bg-red-500"
                        : "bg-muted ring-1 ring-border"
                )}
              />
            ))}
          </div>

          {counts.partial > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">Amber is partly right: some of the marks, not all.</p>
          )}

          <WhereTheMarksWent questions={questions} answers={session?.answers ?? []} />

          {/* An equation answer has no option to re-mark, so it is the one thing that does not move
              to the account. Saying so is the difference between "your work is safe" and "your work
              vanished". */}
          {equationAnswers > 0 && (
            <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
              <p dir="rtl" lang="ar" className="text-sm font-medium leading-relaxed">
                {GUEST_EQUATION_SIGNUP_AR}
              </p>
              <p className="mt-1.5 text-xs text-muted-foreground">{GUEST_EQUATION_SIGNUP_EN}</p>
            </div>
          )}

          <div className="mt-8 rounded-xl bg-muted/50 p-4">
            <p dir="rtl" lang="ar" className="text-base font-medium leading-relaxed">
              {GUEST_RESULTS_SIGNUP_AR}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {GUEST_RESULTS_SIGNUP_EN}
            </p>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <Link to={signupLink(board)} className={primaryButton}>
              Start your journey
            </Link>
            <button type="button" onClick={startNewSet} className={quietButton}>
              {canGetNew ? `Try ${GUEST_SET_SIZE} new questions` : "Practice again"}
            </button>
          </div>
        </div>
      </>
    );
  }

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
          onAnswered={(id, result, selected, scored) => record(id, result, selected, scored)}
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
            <p className="text-sm text-muted-foreground">
              {question.format === "mcq" || question.format === "mcq_table"
                ? "Choose an answer to continue."
                : "Write your answer and check the mark scheme to continue."}
            </p>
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
  if (user) return <Navigate to="/practice" replace />;
  if (!board) return <BoardPicker />;
  return <GuestSession key={board} board={board} />;
}