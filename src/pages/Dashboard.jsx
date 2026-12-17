import { useLocation } from "react-router-dom";
import { Bookmark, Flame, ListChecks, Rocket, Sparkles, Target } from "lucide-react";

import Card from "../components/Card";
import ChapterMastery from "../components/dashboard/ChapterMastery";
import DashboardSkeleton from "../components/dashboard/DashboardSkeleton";
import KpiCard from "../components/dashboard/KpiCard";
import NextStepCard, { useNextStep } from "../components/dashboard/NextStepCard";
import ResumeCard from "../components/dashboard/ResumeCard";
import WeekActivity from "../components/dashboard/WeekActivity";
import EmptyState from "../components/EmptyState";
import TodayTasksCard from "../components/TodayTasksCard";
import WelcomeModal from "../components/WelcomeModal";
import { toneFor } from "../lib/analytics";
import { useAuth } from "../lib/auth";
import { freeNote, useFreeTopics } from "../lib/freeTopics";
import { greetingText, useGreetingIndex } from "../lib/greeting";
import { cleanMeta } from "../lib/report";
import MascotOwl, { useMascotState } from "../components/MascotOwl";
import { useUpgrade } from "../lib/upgrade";
import { useStudentStats } from "../lib/useStudentStats";
import { useTodayPlan } from "../lib/useTodayPlan";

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
  // Today's task comes from the same function the Plan page uses, so the two screens agree.
  const { today: todayTasks } = useTodayPlan(data?.stats, data?.topics);
  const location = useLocation();
  const notice = location.state?.notice; // e.g. the challenge had no questions yet
  const nextStep = useNextStep(); // ONE promo card at a time
  const greetingIndex = useGreetingIndex(); // stable for the whole visit (sessionStorage)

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

  const { stats, topics, bookmarkCount } = data;
  const empty = stats.attempts === 0;
  const firstName = profile.full_name.split(" ")[0];
  // The bubble only has a tail when there is someone to point at: with her switch off she draws
  // nothing, and a speech bubble whose tail points at empty space reads as broken, which is worst
  // for the student on their first day, before anything has been switched on for them.
  const mascotShown = useMascotState().show;
  // "Other" is an option on the signup form, and old rows hold dashes and junk: cleanMeta drops
  // those, so the line shows a year only when it is a real one, and the school on its own when it
  // is not. Nothing invented to fill the gap.
  const metaLine =
    [cleanMeta(profile.school_year), cleanMeta(profile.school, { needsLetter: true })]
      .filter(Boolean)
      .join(" · ") || "Here's how your Biology revision is going.";
  const accuracyTone = stats.accuracy == null ? null : toneFor(stats.accuracy);

  const streakSub = stats.practisedToday
    ? "You've practised today. Great!"
    : stats.streak > 0
      ? "Practise today to keep it going"
      : "Answer a question to start a streak";

  return (
    <div className="w-full min-w-0 max-w-full space-y-6 sm:space-y-8">
      {/* Dodo stands here, under the header, and the sentence beside her is what she says. With her
          switch off she renders nothing and this row is just the greeting, exactly as before. */}
      <div className="flex min-w-0 items-start gap-2">
        <MascotOwl />
        <div className="min-w-0 flex-1">
          {/* Her line, in a bubble whose tail points at her beak, so it reads as her saying it
              rather than the page captioning her. The words are in the first paint: nothing is
              typed, staged or faded in, because a greeting a student waits for is a greeting he
              has already scrolled past. RTL, so the bubble sits to her right and the text starts
              at the right edge; the tail is on the left, at her beak. */}
          <div
            className={
              "relative rounded-2xl border border-border/60 bg-card px-3.5 py-2.5" +
              (mascotShown
                ? " rounded-bl-sm before:absolute before:-left-[5px] before:top-3 before:size-2 before:rotate-45 before:border-b before:border-l before:border-border/60 before:bg-card"
                : "")
            }
          >
            <h1 dir="rtl" lang="ar" className="text-balance break-words text-xl font-semibold leading-snug tracking-tight">
              {greetingText(greetingIndex, firstName) + "\u200F"} {/* RLM keeps trailing ! or ؟ on the left end after an English word */}
            </h1>
          </div>
          <p className="mt-1.5 break-words text-sm text-muted-foreground">
            {metaLine}
          </p>
        </div>
      </div>

      <WelcomeModal />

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

      {/* weekly activity bar chart, right under the next action (hidden until there is something to chart) */}
      {!empty && (
        <div className="min-w-0">
          <WeekActivity week={stats.week} total={stats.weekCount} />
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
          tone={stats.streak > 0 ? "text-amber-500" : "text-amber-500/70"}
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
        // min-w-0 matters: without it a long chapter name can stretch the column wider than the phone screen
        <div className="w-full min-w-0">
          <ChapterMastery chapters={stats.byTopic} />
        </div>
      )}

      {/* today's revision tasks, same component as on /revision */}
      {/* Same card, same props as the Plan page: without solvedToday the dashboard always said 0 done today */}
      <TodayTasksCard day={todayTasks} solvedToday={stats.todayCount} streak={stats.streak} streakFrozen={stats.streakFrozen} />
    </div>
  );
}
