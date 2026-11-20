import { Link } from "react-router-dom";
import { CalendarCheck, Clock, FlaskConical, Lock, Pencil, Play, Sparkles, Timer } from "lucide-react";

import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import RevisionActions from "../components/RevisionActions";
import StudyPlanner from "../components/StudyPlanner";
import TodayTasksCard from "../components/TodayTasksCard";
import { chapterLabel, toneFor } from "../lib/analytics";
import { COMMAND_WORDS, EXAM_TIPS } from "../lib/examTips";
import { MIN_ATTEMPTS, TARGET, buildPlan, pickFocus, rankChapters } from "../lib/planner";
import { useAuth } from "../lib/auth";
import { boardLabel } from "../lib/practice";
import { useStudentStats } from "../lib/useStudentStats";
import { cx } from "../lib/utils";

const TIP_ICONS = { timer: Timer, pen: Pencil, flask: FlaskConical };

function chapterLink(topicId) {
  return `/practice/session?mode=classified&topic=${topicId}`;
}

function WeakestChapters({ attempted }) {
  const shown = attempted.slice(0, 8);
  return (
    <Card>
      <h2 className="font-semibold tracking-tight">Your weakest chapters</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Ranked from lowest to highest accuracy, adjusted for how many questions you have answered.
        Target: {TARGET}% or more in every chapter.
      </p>
      <ol className="mt-5 space-y-4">
        {shown.map((c, i) => {
          const tone = toneFor(c.accuracy);
          return (
            <li key={c.topic.id} className="flex items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-semibold">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium">{chapterLabel(c.topic)}</span>
                  <span className={cx("shrink-0 font-semibold", tone.text)}>{c.accuracy}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cx("h-full rounded-full", tone.bar)}
                    style={{ width: `${Math.max(c.accuracy, 2)}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {c.attempts} answered · {tone.label}
                </p>
              </div>
              <Link
                to={chapterLink(c.topic.id)}
                className="hidden h-9 shrink-0 items-center rounded-full border border-border px-3.5 text-sm font-medium transition hover:bg-muted sm:inline-flex"
              >
                Practise
              </Link>
            </li>
          );
        })}
      </ol>
      {attempted.length > shown.length && (
        <p className="mt-4 text-xs text-muted-foreground">
          +{attempted.length - shown.length} stronger chapters not shown
        </p>
      )}
    </Card>
  );
}

function PlanDay({ day }) {
  const tone = day.chapter && day.chapter.accuracy != null ? toneFor(day.chapter.accuracy) : null;
  const date = day.date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return (
    <Card className="flex flex-col">
      <div className="flex items-center justify-between text-xs">
        <span className="rounded-full bg-accent px-2.5 py-1 font-semibold text-accent-foreground">
          Day {day.index} · {date}
        </span>
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <Clock className="size-3.5" /> {day.minutes} min
        </span>
      </div>

      <h3 className="mt-3 font-semibold leading-snug">
        {day.chapter ? chapterLabel(day.chapter.topic) : "Review day"}
      </h3>
      {day.chapter && (
        <p className={cx("mt-0.5 text-xs", tone ? tone.text : "text-muted-foreground")}>
          {day.chapter.accuracy == null
            ? "Not started yet"
            : `${day.chapter.accuracy}% so far · ${tone.label}`}
        </p>
      )}

      <ul className="mt-3 flex-1 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-primary">
        {day.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>

      <Link
        to={day.link}
        className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
      >
        <Play className="size-4" /> {day.linkLabel}
      </Link>
    </Card>
  );
}

function Tips({ board }) {
  const set = EXAM_TIPS[board];
  if (!set) return null;
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Exam technique for an A*</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {set.name}. {set.note}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {set.papers.map((p) => {
          const Icon = TIP_ICONS[p.icon];
          return (
            <Card key={p.key} className="flex flex-col">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <Icon className="size-5" />
                </span>
                <h3 className="font-semibold leading-snug">{p.title}</h3>
              </div>
              <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs font-medium">{p.summary}</p>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed marker:text-primary">
                {p.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <Card>
        <h3 className="font-semibold tracking-tight">Command words: what to write</h3>
        <dl className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {COMMAND_WORDS.map(([word, meaning]) => (
            <div key={word}>
              <dt className="text-sm font-semibold text-primary">{word}</dt>
              <dd className="text-sm text-muted-foreground">{meaning}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </section>
  );
}

export default function Revision() {
  const { board } = useAuth(); // the student's locked exam board
  const { loading, error, data } = useStudentStats();

  if (loading || !board) {
    return <p className="py-24 text-center text-sm text-muted-foreground">Building your plan…</p>;
  }
  if (error || !data) {
    return (
      <Card className="mx-auto max-w-md text-center text-sm text-muted-foreground">
        We couldn't load your progress. Please refresh the page.
      </Card>
    );
  }

  const { stats, topics, bookmarkCount } = data;
  const boardAttempts = stats.attempts; // already only this board's answers
  const ready = boardAttempts >= MIN_ATTEMPTS;

  const ranked = rankChapters(stats, topics, board);
  const focus = pickFocus(ranked);
  const plan = ready ? buildPlan(focus, board) : [];
  const toGo = MIN_ATTEMPTS - boardAttempts;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Revision planner</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            A weekly plan built from your own results.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium">
          <Lock className="size-3.5 text-muted-foreground" />
          {boardLabel(board)}
        </span>
      </div>

      <RevisionActions missedCount={stats.missedCount} bookmarkCount={bookmarkCount} />

      <StudyPlanner board={board} topics={topics} stats={stats} />

      {!ready ? (
        <EmptyState
          icon={Sparkles}
          title="Answer a few questions to unlock your plan"
          action={{ to: "/practice", label: "Start practicing" }}
        >
          {boardAttempts === 0
            ? `Answer at least ${MIN_ATTEMPTS} questions on this syllabus and Pasty will rank your weakest chapters and build a 7-day plan.`
            : `You've answered ${boardAttempts} so far. ${toGo} more ${toGo === 1 ? "answer" : "answers"} and your plan will appear.`}
        </EmptyState>
      ) : (
        <>
          <TodayTasksCard day={plan[0]} />

          {ranked.attempted.length > 0 && (
            <WeakestChapters attempted={ranked.attempted} />
          )}

          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                  <CalendarCheck className="size-5 text-primary" /> Your 7-day plan
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Weak chapters come first, then chapters you haven't started. It updates as you practise.
                </p>
              </div>
            </div>
            {plan.length === 0 ? (
              <Card className="text-center text-sm text-muted-foreground">
                There are no chapters for this syllabus yet.
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {plan.map((d) => (
                  <PlanDay key={d.index} day={d} />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <Tips board={board} />
    </div>
  );
}