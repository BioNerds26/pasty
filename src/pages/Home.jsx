import { Check, CirclePlay, ListChecks, Target } from "lucide-react";
import { Link, Navigate } from "react-router-dom";

import PilotCard from "../components/PilotCard";
import Skeleton from "../components/Skeleton";
import { useAuth } from "../lib/auth";
import { freeAccessItem, useFreeTopics } from "../lib/freeTopics";
import { usePilot } from "../lib/maintenance";
import { PLANS, formatEgp } from "../lib/plan";
import { BOARDS } from "../lib/practice";
import { useUpgrade } from "../lib/upgrade";

const FEATURES = [
  {
    icon: ListChecks,
    title: "Classified & Yearly Papers",
    text: "Practice Paper 2 (MCQ), Paper 4 (Theory) and Paper 6 (ATP), filtered by chapter or exam session.",
  },
  {
    icon: CirclePlay,
    title: "Video Explanation per Question",
    text: "Stuck on a question? Watch a clear step-by-step video walkthrough right beside the diagram.",
  },
  {
    icon: Target,
    title: "A* Revision Plan & Parent Reports",
    text: "Automatic weak-chapter detection and one-click WhatsApp progress reports for parents.",
  },
];

const PRO_ITEMS = [
  "All chapters",
  "Full past papers",
  "All video explanations",
  "A* revision planner",
  "Parent reports",
];

const primaryButton =
  "inline-flex h-12 items-center justify-center rounded-xl bg-primary px-7 text-sm font-semibold text-primary-foreground transition hover:opacity-90";
const outlineButton =
  "inline-flex h-12 items-center justify-center rounded-xl border border-border/60 bg-transparent px-7 text-sm font-semibold transition hover:bg-muted";
const quietLink =
  "font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline";

function Included({ items }) {
  return (
    <ul className="mt-6 space-y-3 text-sm">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5">
          <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" strokeWidth={3} />
          {item}
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  const { user, loading, isPro } = useAuth();
  const { openUpgrade } = useUpgrade();
  const pilot = usePilot();
  const loggedIn = Boolean(user);
  const freeTopics = useFreeTopics(null); // which chapters are free, for the pricing card wording
  const FREE_ITEMS = [freeAccessItem(freeTopics), "Basic dashboard"];

  // Opening the app while logged in: go straight to the main inside page
  if (!loading && user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="space-y-24 pb-8 sm:space-y-28">
      {/* ---------- Hero ---------- */}
      <section className="mx-auto flex max-w-3xl flex-col items-center py-12 text-center sm:py-20">
        <span className="rounded-full border border-border/60 bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground">
          Cambridge IGCSE 0610 · Edexcel 4BI1
        </span>
        <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
          Master IGCSE Biology with Video-Guided Past Papers
        </h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Practise real exam questions by chapter or by paper, with a video walkthrough for every one.
          <br className="hidden sm:block" /> Find your weak spots and revise for an A*.
        </p>

        <div className="mt-10 flex min-h-12 w-full flex-col items-center gap-5">
          {loading ? (
            <>
              <Skeleton className="h-5 w-64" />
              <div className="flex w-full max-w-md flex-col gap-3 sm:flex-row">
                <Skeleton className="h-12 flex-1" />
                <Skeleton className="h-12 flex-1" />
              </div>
            </>
          ) : loggedIn ? (
            <Link to="/dashboard" className={primaryButton}>
              Go to Dashboard
            </Link>
          ) : (
            <>
              {/* The one main call to action: free practice, no account */}
              <div className="flex w-full max-w-md flex-col items-center gap-3">
                <p className="text-base font-semibold">Practice for free · no account needed</p>
                <div className="flex w-full flex-col gap-3 sm:flex-row">
                  {BOARDS.map((b) => (
                    <Link key={b.value} to={`/try?board=${b.value}`} className={`${primaryButton} w-full sm:flex-1`}>
                      {b.short}
                    </Link>
                  ))}
                </div>
              </div>
              {/* Quiet secondary actions */}
              <p className="text-sm">
                <Link to="/signup" className={quietLink}>
                  Create account
                </Link>
                <span aria-hidden="true" className="mx-3 text-muted-foreground/60">
                  ·
                </span>
                <Link to="/login" className={quietLink}>
                  Log in
                </Link>
              </p>
            </>
          )}
        </div>
      </section>

      {/* ---------- Features ---------- */}
      <section id="features" className="scroll-mt-24">
        <div className="grid gap-6 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-border/60 bg-card p-6">
              <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
                <Icon className="size-5" />
              </span>
              <h2 className="mt-5 font-semibold tracking-tight">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Pricing (or the pilot card while the price is being settled) ---------- */}
      <section id="pricing" className="scroll-mt-24">
        {pilot ? (
          <>
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight">Unlock Pasty Pro</h2>
            </div>
            <div className="mt-10">
              <PilotCard />
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight">Simple, transparent pricing</h2>
              <p className="mt-3 text-muted-foreground">Start free. Upgrade when you are ready for every chapter.</p>
            </div>

            <div className="mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
              {/* Free */}
              <div className="flex flex-col rounded-2xl border border-border/60 bg-card p-6 sm:p-8">
                <h3 className="font-semibold">Free Trial</h3>
                <p className="mt-4 text-4xl font-bold tracking-tight">{formatEgp(0)}</p>
                <p className="mt-1 text-sm text-muted-foreground">No payment needed</p>
                <Included items={FREE_ITEMS} />
                <div className="mt-auto pt-8">
                  <Link to={loggedIn ? "/practice" : "/signup"} className={`${outlineButton} w-full`}>
                    {loggedIn ? "Go to Practice" : "Start Free"}
                  </Link>
                </div>
              </div>

              {/* Pro */}
              <div className="flex flex-col rounded-2xl border border-primary bg-card p-6 sm:p-8">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">Pasty Pro</h3>
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                    Everything unlocked
                  </span>
                </div>
                <p className="mt-4 text-4xl font-bold tracking-tight">
                  {formatEgp(PLANS[0].price)}
                  <span className="ml-1.5 text-base font-medium text-muted-foreground">{PLANS[0].period}</span>
                </p>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  {PLANS.slice(1).map((p) => (
                    <li key={p.id}>
                      {formatEgp(p.price)} {p.period}
                    </li>
                  ))}
                </ul>
                <Included items={PRO_ITEMS} />
                <div className="mt-auto pt-8">
                  {isPro ? (
                    <p className="rounded-xl border border-border/60 px-4 py-3 text-center text-sm text-muted-foreground">
                      You are on Pasty Pro
                    </p>
                  ) : loggedIn ? (
                    <button type="button" onClick={() => openUpgrade()} className={`${outlineButton} w-full`}>
                      Upgrade to Pro
                    </button>
                  ) : (
                    <Link to="/signup" className={`${outlineButton} w-full`}>
                      Create account to upgrade
                    </Link>
                  )}
                </div>
              </div>
            </div>
            <p className="mt-6 text-center text-xs text-muted-foreground">
              Pay with Vodafone Cash or InstaPay from inside the app. Prices are in Egyptian Pounds (EGP).
            </p>
          </>
        )}
      </section>
    </div>
  );
}
