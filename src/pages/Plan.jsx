import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, ChevronDown, ChevronUp, Lock, RefreshCw, Sparkles } from "lucide-react";

import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import StudyPlanner from "../components/StudyPlanner";
import TodayTasksCard from "../components/TodayTasksCard";
import { chapterLabel, toneFor } from "../lib/analytics";
import { useAuth } from "../lib/auth";
import { MIN_ATTEMPTS, TARGET, buildPlan, pickFocus, rankChapters } from "../lib/planner";
import { boardLabel } from "../lib/practice";
import { useYear9Scope } from "../lib/useCorePapers";
import { useStudentStats } from "../lib/useStudentStats";
import { cx } from "../lib/utils";

function WeakestChapters({ attempted }) {
  const shown = attempted.slice(0, 6);
  return (
    <Card>
      <h2 className="font-semibold tracking-tight">Weakest chapters to focus on</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Ranked from lowest to highest accuracy · Target: {TARGET}%+
      </p>
      <ol className="mt-4 space-y-3.5">
        {shown.map((c, i) => {
          const tone = toneFor(c.accuracy);
          return (
            <li key={c.topic.id} className="flex items-center gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-semibold">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium">{chapterLabel(c.topic)}</span>
                  <span className={cx("shrink-0 font-semibold", tone.text)}>{c.accuracy}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cx("h-full rounded-full", tone.bar)}
                    style={{ width: `${Math.max(c.accuracy, 2)}%` }}
                  />
                </div>
              </div>
              <Link
                to={`/practice/session?mode=classified&topic=${c.topic.id}`}
                className="inline-flex h-8 shrink-0 items-center rounded-full border border-border px-3 text-xs font-medium transition hover:bg-muted"
              >
                Practise
              </Link>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

export default function Plan() {
  const { board, profile } = useAuth();
  const yearScope = useYear9Scope(profile); // Year 9 Cambridge: Core papers only
  const scope = yearScope.active ? yearScope.allowed : null;
  const { loading, error, data } = useStudentStats();
  const [schedule, setSchedule] = useState(null);
  const [quickMode, setQuickMode] = useState(false);
  const [rolloverHandled, setRolloverHandled] = useState(false);
  const [rolloverBonus, setRolloverBonus] = useState(0);
  const [showWeak, setShowWeak] = useState(false);

  if (loading || !board) {
    return <p className="py-24 text-center text-sm text-muted-foreground">Loading your study plan…</p>;
  }
  if (error || !data) {
    return (
      <Card className="mx-auto max-w-md text-center text-sm text-muted-foreground">
        We couldn't load your progress. Please refresh the page.
      </Card>
    );
  }

  const { stats, topics } = data;
  const ranked = rankChapters(stats, topics, board);
  const focus = pickFocus(ranked);
  const fallbackPlan = stats.attempts >= MIN_ATTEMPTS ? buildPlan(focus, board, new Date(), scope) : [];

  // Use personalized StudyPlanner today card if configured, otherwise fallback to adaptive weak-chapter plan
  const todayHero = schedule?.days?.[0] ?? fallbackPlan[0] ?? null;
  const baseTarget = todayHero?.targetQuestions ?? 15;
  const effectiveTarget = baseTarget + rolloverBonus;

  // Calm catch-up prompt if student solved 0 questions yesterday but already has an active history
  const missedYesterday = stats.attempts >= MIN_ATTEMPTS && stats.yesterdayCount === 0 && !rolloverHandled;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <CalendarClock className="size-6 text-primary" /> My Study Plan
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            One clear target for today, adapted to your schedule and exams.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium">
          <Lock className="size-3.5 text-muted-foreground" />
          {boardLabel(board)}
        </span>
      </div>

      {/* Calm catch-up banner (never red guilt) */}
      {missedYesterday && todayHero && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3.5 text-sm">
          <p className="text-muted-foreground">
            Missed yesterday? No stress — want to spread <strong className="text-foreground">+3 light review questions</strong> into today's session to stay on pace?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRolloverBonus(3);
                setRolloverHandled(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:opacity-90"
            >
              <RefreshCw className="size-3.5" /> Add +3 Qs gently
            </button>
            <button
              type="button"
              onClick={() => setRolloverHandled(true)}
              className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Keep normal target
            </button>
          </div>
        </div>
      )}

      {/* Hero: Today's tasks + Start Now + 10-min mode */}
      {todayHero ? (
        <TodayTasksCard
          day={todayHero}
          solvedToday={stats.todayCount}
          targetQuestions={effectiveTarget}
          quickMode={quickMode}
          onToggleQuickMode={() => setQuickMode((v) => !v)}
          streak={stats.streak}
          streakFrozen={stats.streakFrozen}
        />
      ) : (
        <EmptyState
          icon={Sparkles}
          title="Solve 5 questions to unlock your adaptive plan"
          action={{ to: "/practice", label: "Start practicing" }}
        >
          Answer a few questions first so Pasty can detect your weak chapters, or set up your exam date below right away.
        </EmptyState>
      )}

      {/* Personal schedule & progressive onboarding */}
      <StudyPlanner board={board} topics={topics} stats={stats} onScheduleReady={setSchedule} />

      {/* Collapsible Weakest Chapters */}
      {ranked.attempted.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowWeak((v) => !v)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
          >
            {showWeak ? "Hide chapter accuracy breakdown" : "Show chapter accuracy breakdown"}
            {showWeak ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>
          {showWeak && (
            <div className="mt-4">
              <WeakestChapters attempted={ranked.attempted} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
