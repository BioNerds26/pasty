import { useEffect } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, Clock, ListChecks, Target } from "lucide-react";

import ReferralCard from "../components/ReferralCard";
import Skeleton from "../components/Skeleton";
import { useAuth } from "../lib/auth";
import { skipChallenge } from "../lib/challenge";
import { migrateGuestAnswers } from "../lib/guest";

// The first screen a brand-new student sees (instead of an empty dashboard):
// a welcome, their personal referral code, and one big button for the 5-Minute Challenge.
export default function WelcomeChallenge() {
  const { user, profile, profileLoading, board } = useAuth();

  // Free practice done before signing up: make sure it reached the account (does nothing if already copied)
  useEffect(() => {
    if (user?.id && board) migrateGuestAnswers(user.id, board).catch(() => {});
  }, [user?.id, board]);

  if (profileLoading || !profile) {
    return (
      <div className="mx-auto max-w-xl space-y-4 py-8">
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }
  // Already did the challenge (or an older account): nothing to show here
  if (profile.has_completed_challenge !== false) return <Navigate to="/dashboard" replace />;

  const first = String(profile.full_name || "").trim().split(/\s+/)[0] || "there";

  return (
    <div className="mx-auto w-full min-w-0 max-w-xl space-y-5 py-2 sm:py-8">
      <div className="text-center">
        <span className="rounded-full border border-border/60 bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground">
          Welcome to Pasty
        </span>
        <h1 className="mt-5 break-words text-3xl font-bold tracking-tight sm:text-4xl">Welcome, {first}! 👋</h1>
        <p className="mt-3 text-muted-foreground">
          Your account is ready. Let's find out where you stand in Biology, in just 5 minutes.
        </p>
      </div>

      <ReferralCard code={profile.referral_code} celebrate />

      <div className="rounded-2xl border border-border/60 bg-card p-4 sm:p-6">
        <Link
          to="/practice/session?mode=challenge"
          className="inline-flex min-h-16 w-full items-center justify-center gap-3 rounded-xl bg-primary px-5 py-3 text-center text-base font-semibold leading-snug text-primary-foreground transition hover:opacity-90 sm:text-lg"
        >
          <span dir="rtl" lang="ar" className="min-w-0">
            ابدأ تحدي الـ 5 دقائق (5 أسئلة سريعة في Chapter 1)
          </span>
          <ArrowRight className="size-5 shrink-0 rtl:rotate-180" />
        </Link>
        <ul className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <li className="inline-flex items-center gap-1.5">
            <ListChecks className="size-3.5" /> 5 questions
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" /> About 5 minutes
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Target className="size-3.5" /> Get your personal study plan
          </li>
        </ul>
      </div>

      <p className="text-center">
        <Link
          to="/dashboard"
          onClick={() => skipChallenge(user.id)}
          className="text-sm text-muted-foreground transition hover:text-foreground"
        >
          Skip for now
        </Link>
      </p>
    </div>
  );
}
