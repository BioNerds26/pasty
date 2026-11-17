import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, CircleCheck, CircleX, Lock, Sparkles } from "lucide-react";

import Skeleton from "../components/Skeleton";
import {
  clearGuest,
  feedbackFor,
  fetchGuestQuestionsById,
  fetchGuestSet,
  readGuest,
  summarize,
  writeGuest,
} from "../lib/guest";
import { BOARDS, normalizeOptions } from "../lib/practice";
import { cx } from "../lib/utils";

const primaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-center text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60";
const outlineButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border/60 bg-transparent px-5 text-sm font-semibold transition hover:bg-muted";

const OPTION = {
  idle: "border-border/60 bg-card hover:border-foreground/25",
  correct: "border-emerald-500 bg-emerald-500/5",
  wrong: "border-red-500 bg-red-500/5",
  dim: "border-border/60 bg-card opacity-60",
};

function Shell({ children }) {
  return <div className="mx-auto w-full min-w-0 max-w-2xl space-y-6 py-2 sm:py-6">{children}</div>;
}

/* ------------------------------ 1. choose the syllabus ------------------------------ */

function PickBoard({ onPick, error }) {
  return (
    <Shell>
      <div className="text-center">
        <span className="rounded-full border border-border/60 bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground">
          Free · No account needed
        </span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Practice for Free (Chapter 1)</h1>
        <p className="mt-3 text-muted-foreground">
          Solve 5 real-style Chapter 1 questions right now and see how you score. Which syllabus do you study?
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {BOARDS.map((b) => (
          <button
            key={b.value}
            type="button"
            onClick={() => onPick(b.value)}
            className="flex min-w-0 flex-col rounded-2xl border border-border/60 bg-card p-5 text-left transition hover:border-primary active:scale-[0.99]"
          >
            <span className="text-base font-semibold">{b.short}</span>
            <span className="mt-1 text-sm text-muted-foreground">{b.blurb}</span>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              Start <ArrowRight className="size-4" />
            </span>
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-center text-sm text-destructive">
          {error}
        </p>
      )}
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-primary hover:underline">
          Log in
        </Link>
      </p>
    </Shell>
  );
}

/* ------------------------------ 2. one question ------------------------------ */

function Question({ question, number, total, onAnswer, onNext, isLast }) {
  const [picked, setPicked] = useState(null);
  const startedAt = useRef(Date.now());
  const options = normalizeOptions(question.options);
  const revealed = picked !== null;

  function choose(key) {
    if (revealed) return;
    setPicked(key);
    const correct = key === question.correct_option;
    onAnswer({
      question_id: question.id,
      selected_option: key,
      is_correct: correct,
      marks_awarded: correct ? Number(question.max_marks) || 1 : 0,
      time_spent_seconds: Math.round((Date.now() - startedAt.current) / 1000),
    });
  }

  const state = (key) => {
    if (!revealed) return "idle";
    if (key === question.correct_option) return "correct";
    if (key === picked) return "wrong";
    return "dim";
  };

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 sm:p-7">
      <p className="whitespace-pre-line break-words text-base font-medium leading-relaxed sm:text-lg">{question.stem}</p>

      {question.stem_image_urls?.length > 0 && (
        <div className="mt-4 space-y-3">
          {question.stem_image_urls.map((url) => (
            <img
              key={url}
              src={url}
              alt="Diagram for this question"
              className="max-h-80 max-w-full rounded-xl border border-border bg-white object-contain"
            />
          ))}
        </div>
      )}

      <div className="mt-6 space-y-3" role="radiogroup" aria-label="Answer options">
        {options.map(({ key, text }) => {
          const s = state(key);
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={picked === key}
              disabled={revealed}
              onClick={() => choose(key)}
              className={cx(
                "flex w-full min-w-0 items-start gap-3 rounded-xl border p-4 text-left text-sm transition",
                OPTION[s]
              )}
            >
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border text-xs font-semibold">
                {key}
              </span>
              <span className="min-w-0 flex-1 break-words leading-relaxed">{text}</span>
              {s === "correct" && <CircleCheck className="size-5 shrink-0 text-emerald-500" />}
              {s === "wrong" && <CircleX className="size-5 shrink-0 text-red-500" />}
            </button>
          );
        })}
      </div>

      {revealed && (
        <div
          className={cx(
            "mt-5 rounded-xl border p-4 text-sm",
            picked === question.correct_option
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-red-500/40 bg-red-500/10"
          )}
        >
          <strong>
            {picked === question.correct_option ? "Correct!" : `Not quite. The correct answer is ${question.correct_option}.`}
          </strong>
          {question.examiner_notes && <p className="mt-1.5 leading-relaxed text-muted-foreground">{question.examiner_notes}</p>}
        </div>
      )}

      <div className="mt-6 flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          Question {number} of {total}
        </span>
        {revealed && (
          <button type="button" onClick={onNext} className={primaryButton}>
            {isLast ? "See my results" : "Next question"} <ArrowRight className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ 3. results + sign-up push ------------------------------ */

function Results({ topic, questions, answers, onRestart }) {
  const r = summarize(questions, answers);
  const fb = feedbackFor(r.accuracy);
  const tone = r.accuracy >= 80 ? "text-emerald-600 dark:text-emerald-400" : r.accuracy >= 50 ? "text-primary" : "text-amber-600 dark:text-amber-400";

  return (
    <Shell>
      <div className="rounded-2xl border border-border/60 bg-card p-5 text-center sm:p-8">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Your performance summary</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/60 p-4">
            <div className="text-3xl font-bold tracking-tight">
              {r.got}
              <span className="text-lg font-semibold text-muted-foreground"> / {r.max}</span>
            </div>
            <div className="mt-1 text-xs text-muted-foreground">Score</div>
          </div>
          <div className="rounded-xl bg-muted/60 p-4">
            <div className={cx("text-3xl font-bold tracking-tight", tone)}>{r.accuracy}%</div>
            <div className="mt-1 text-xs text-muted-foreground">Accuracy</div>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-border/60 p-4 text-left">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Topic feedback</p>
          <p className="mt-1.5 break-words font-semibold">
            {topic ? `Chapter ${topic.chapter_number}: ${topic.title}` : "Chapter 1"}
          </p>
          <p className="mt-1 text-sm">
            <span className={cx("font-semibold", tone)}>{fb.label}.</span>{" "}
            <span className="text-muted-foreground">{fb.text}</span>
          </p>
          {r.missed.length > 0 && (
            <div className="mt-3 border-t border-border/60 pt-3">
              <p className="text-xs font-medium text-muted-foreground">To revise</p>
              <ul className="mt-1.5 space-y-1.5 text-sm">
                {r.missed.map((q) => (
                  <li key={q.id} className="flex min-w-0 gap-2">
                    <CircleX className="mt-0.5 size-4 shrink-0 text-red-500" />
                    <span className="line-clamp-2 min-w-0 break-words text-muted-foreground">{q.stem}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-primary/40 bg-primary/5 p-5 text-center sm:p-8">
        <Sparkles className="mx-auto size-6 text-primary" />
        <Link to="/signup" className={cx(primaryButton, "mt-4 w-full leading-snug")}>
          Create a Free Account to Save Your Stats, Unlock Your Personalized A* Plan &amp; Get Your Referral Discount Code
        </Link>
        <p className="mt-3 text-xs text-muted-foreground">
          Free, takes a minute. Your answers from this practice are saved to your account automatically.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={onRestart} className={outlineButton}>
          Try 5 new questions
        </button>
        <Link to="/login" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          I already have an account
        </Link>
      </div>
    </Shell>
  );
}

/* ------------------------------ page ------------------------------ */

export default function GuestPractice() {
  const [step, setStep] = useState("start"); // start | loading | play | done | empty
  const [board, setBoard] = useState(null);
  const [topic, setTopic] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState("");

  // Pick up a practice that was already started in this tab (a page refresh must not lose it)
  useEffect(() => {
    const saved = readGuest();
    if (!saved || saved.questionIds.length === 0) return;
    let cancelled = false;
    setStep("loading");
    Promise.all([
      fetchGuestQuestionsById(saved.questionIds),
      fetchGuestSet(saved.board).then((s) => s.topic).catch(() => null),
    ])
      .then(([qs, t]) => {
        if (cancelled) return;
        if (qs.length === 0) {
          clearGuest();
          return setStep("start");
        }
        setBoard(saved.board);
        setTopic(t);
        setQuestions(qs);
        setAnswers(saved.answers);
        setIndex(Math.min(saved.answers.length, qs.length - 1));
        setStep(saved.answers.length >= qs.length ? "done" : "play");
      })
      .catch(() => {
        if (!cancelled) {
          clearGuest();
          setStep("start");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function start(chosen) {
    setError("");
    setStep("loading");
    try {
      const set = await fetchGuestSet(chosen);
      if (set.questions.length === 0) {
        setBoard(chosen);
        return setStep("empty");
      }
      setBoard(chosen);
      setTopic(set.topic);
      setQuestions(set.questions);
      setAnswers([]);
      setIndex(0);
      writeGuest({ board: chosen, questionIds: set.questions.map((q) => q.id), answers: [] });
      setStep("play");
    } catch {
      setError("We couldn't load the questions. Check your connection and try again.");
      setStep("start");
    }
  }

  function record(answer) {
    setAnswers((list) => {
      const next = [...list, answer];
      writeGuest({ board, questionIds: questions.map((q) => q.id), answers: next });
      return next;
    });
  }

  function next() {
    if (index + 1 >= questions.length) return setStep("done");
    setIndex(index + 1);
    window.scrollTo({ top: 0 });
  }

  function restart() {
    clearGuest();
    setAnswers([]);
    setQuestions([]);
    start(board);
  }

  if (step === "start") return <PickBoard onPick={start} error={error} />;

  if (step === "loading") {
    return (
      <Shell>
        <Skeleton className="mx-auto h-8 w-64 max-w-full" />
        <Skeleton className="h-64 w-full" />
      </Shell>
    );
  }

  if (step === "empty") {
    return (
      <Shell>
        <div className="rounded-2xl border border-border/60 bg-card p-8 text-center">
          <Lock className="mx-auto size-6 text-muted-foreground" />
          <h1 className="mt-4 text-lg font-semibold">Free questions are coming soon</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            There are no free Chapter 1 questions for this syllabus yet. Create a free account and we will let you in as soon as they are ready.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/signup" className={primaryButton}>
              Create a Free Account
            </Link>
            <button type="button" onClick={() => setStep("start")} className={outlineButton}>
              Choose another syllabus
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  if (step === "done") return <Results topic={topic} questions={questions} answers={answers} onRestart={restart} />;

  const question = questions[index];
  return (
    <Shell>
      <div>
        <button
          type="button"
          onClick={() => {
            clearGuest();
            setStep("start");
          }}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Change syllabus
        </button>
        <div className="mt-3 flex items-center gap-3">
          <div
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={index}
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-label="Progress"
          >
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(answers.length / questions.length) * 100}%` }} />
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <Check className="size-3.5" /> {answers.length}/{questions.length}
          </span>
        </div>
      </div>
      <Question
        key={question.id}
        question={question}
        number={index + 1}
        total={questions.length}
        onAnswer={record}
        onNext={next}
        isLast={index + 1 >= questions.length}
      />
    </Shell>
  );
}
