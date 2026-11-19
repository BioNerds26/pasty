import { Link, useLocation } from "react-router-dom";
import { Bookmark, FileText, Flame, ListChecks, Lock, Rocket, Sparkles, Target } from "lucide-react";

import Card from "../components/Card";
import ChapterMastery from "../components/dashboard/ChapterMastery";
import DashboardSkeleton from "../components/dashboard/DashboardSkeleton";
import KpiCard from "../components/dashboard/KpiCard";
import QuickActions from "../components/dashboard/QuickActions";
import NextStepCard, { useNextStep } from "../components/dashboard/NextStepCard";
import ResumeCard from "../components/dashboard/ResumeCard";
import WeekActivity from "../components/dashboard/WeekActivity";
import EmptyState from "../components/EmptyState";
import { toneFor } from "../lib/analytics";
import { useAuth } from "../lib/auth";
import { freeNote, useFreeTopics } from "../lib/freeTopics";
import { boardLabel } from "../lib/practice";
import { useUpgrade } from "../lib/upgrade";
import { useStudentStats } from "../lib/useStudentStats";

function Message({ children }) {
  return (
    <Card className="mx-auto max-w-md text-center text-sm text-muted-foreground">{children}</Card>
  );
}

export default function Dashboard() {
  const { profile, profileLoading, isPro, isExpired, board } = useAuth();
  const freeTopics = useFreeTopics(board); // which chapters are free (for the wording only)
  const { openUpgrade } = useUpgrade();
  const { loading, error, data } = useStudentStats();
  const location = useLocation();
  const notice = location.state?.notice; // e.g. the challenge had no questions yet
  const nextStep = useNextStep(); // ONE promo card at a time

  if (profileLoading || loading) {
    return <DashboardSkeleton />;
  }
  if (!profile) {
    return (
      <Message>
        We couldn't load your profile. Try refreshing the page, or log out and back in.
      </Message>
    );
  }
  if (error || !data) {
    return <Message>We couldn't load your progress. Please refresh the page.</Message>;
  }

  const { stats, bookmarkCount } = data;
  const empty = stats.attempts === 0;
  const firstName = profile.full_name.split(" ")[0];
  const accuracyTone = stats.accuracy == null ? null : toneFor(stats.accuracy);

  const streakSub = stats.practisedToday
    ? "You've practised today. Great!"
    : stats.streak > 0
      ? "Practise today to keep it going"
      : "Answer a question to start a streak";

  return (
    <div className="w-full min-w-0 max-w-full space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold tracking-tight">Welcome back, {firstName}</h1>
          <p className="mt-1 break-words text-sm text-muted-foreground">
            {[profile.school_year, profile.school].filter(Boolean).join(" · ") ||
              "Here's how your Biology revision is going."}
          </p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="inline-flex h-10 items-center gap-2 rounded-full border border-border/60 bg-card px-4 text-sm font-medium">
          <Lock className="size-3.5 text-muted-foreground" />
          {boardLabel(profile.board)}
        </span>
        <Link
          to="/report"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-border/60 bg-transparent px-4 text-sm font-medium transition hover:bg-muted"
        >
          <FileText className="size-4 text-muted-foreground" />
          Parent report
        </Link>
        </div>
      </div>

      <ResumeCard solved={stats.attempts} />

      {notice && (
        <p role="status" className="rounded-xl border border-border/60 bg-card p-4 text-sm text-muted-foreground">{notice}</p>
      )}

      {nextStep && <NextStepCard step={nextStep} />}

      {!isPro && !isExpired && !nextStep && (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/60 bg-card px-4 py-4 text-sm sm:px-6">
          <span className="min-w-0 text-muted-foreground">
            <strong className="font-semibold text-foreground">Free plan:</strong> {freeNote(freeTopics, "open as a trial")} Upgrade to unlock every
            chapter, all past papers and video explanations.
          </span>
          <button
            type="button"
            onClick={() => openUpgrade()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border/60 bg-transparent px-4 text-sm font-semibold transition hover:bg-muted"
          >
            <Sparkles className="size-4 text-primary" /> Upgrade to Pro
          </button>
        </div>
      )}

      <div className="grid w-full min-w-0 grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          icon={ListChecks}
          label="Questions solved"
          value={stats.attempts}
          sub={empty ? "Your first one is waiting" : `${stats.unique} different questions`}
        />
        <KpiCard
          icon={Target}
          label="Overall accuracy"
          value={stats.accuracy == null ? "—" : `${stats.accuracy}%`}
          sub={accuracyTone ? `${stats.marks} / ${stats.maxMarks} marks · ${accuracyTone.label}` : "Answer questions to see this"}
          tone={accuracyTone?.text}
        />
        <KpiCard
          icon={Flame}
          label="Daily streak"
          value={`${stats.streak} ${stats.streak === 1 ? "day" : "days"}`}
          sub={streakSub}
          tone={stats.streak > 0 ? "text-amber-500" : "text-muted-foreground"}
        />
        <KpiCard
          icon={Bookmark}
          label="Bookmarked"
          value={bookmarkCount}
          sub={bookmarkCount === 0 ? "Save tricky questions to revisit" : "Questions saved"}
        />
      </div>

      {empty ? (
        <EmptyState
          icon={Rocket}
          title="Start your first practice session"
        >
          Answer a few questions and this page will fill with your accuracy, chapter mastery,
          weekly activity and a revision plan built around your weak spots.
        </EmptyState>
      ) : (
        // grid-cols-1 matters: without it a long chapter name can stretch the column wider than the phone screen
        <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0 md:col-span-2 lg:row-span-2">
            <ChapterMastery chapters={stats.byTopic} />
          </div>
          <div className="min-w-0 md:col-span-1 lg:col-span-2">
            <QuickActions missedCount={stats.missedCount} bookmarkCount={bookmarkCount} />
          </div>
          <div className="min-w-0 md:col-span-1 lg:col-span-2">
            <WeekActivity week={stats.week} total={stats.weekCount} />
          </div>
        </div>
      )}
    </div>
  );
}
