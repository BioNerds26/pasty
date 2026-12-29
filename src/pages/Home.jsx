import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Link, Navigate } from "react-router-dom";

import HeroArt, { HERO_CONCEPTS } from "../components/HeroArt";
import ThreeSteps from "../components/ThreeSteps";
import PilotCard from "../components/PilotCard";
import Skeleton from "../components/Skeleton";
import { useAuth } from "../lib/auth";
import { freeAccessItem, useFreeTopics } from "../lib/freeTopics";
import { usePilot } from "../lib/maintenance";
import { PLANS, formatEgp } from "../lib/plan";
import { VIDEO_PRO_ITEM } from "../lib/copyClaims";
import { VISIBLE_BOARDS } from "../lib/practice";
import { useUpgrade } from "../lib/upgrade";
import { cx } from "../lib/utils";

const PRO_ITEMS = [
  "All chapters",
  "Full past papers",
  VIDEO_PRO_ITEM,
  "A* revision planner",
  "Parent reports",
];

// Which hero composition to show. The owner is choosing between ten of them, so a word here switches the page,
// and ?hero=<name> switches it without a rebuild while he looks.
const DEFAULT_CONCEPT = "fan";

// Concepts whose own idea changes the button's words. Everything else keeps the same one.
const CTA_LABEL = { verdict: "Find yours" };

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
  // Which paper the button opens. Cambridge is the bigger cohort, so it is the one already chosen when the
  // page loads; switching is one tap and does not move the button.
  const [board, setBoard] = useState(VISIBLE_BOARDS[0].value);
  const askedConcept = new URLSearchParams(window.location.search).get("hero");
  const concept = HERO_CONCEPTS.includes(askedConcept) ? askedConcept : DEFAULT_CONCEPT;
  // The orbit puts the button at the centre of the composition instead of beside it, so it moves into the art.
  const ctaInArt = concept === "orbit";
  // The grid of circles is 334 tall and only fits above the fold if the two quiet links follow it.
  const linksAfterArt = concept === "fan" || concept === "dodo" || concept === "marking";
  // The fan is wider than a side column, so this concept puts the cards under the words instead of beside them.
  const stacked = linksAfterArt;
  const quietLinks = (
    <p className="mt-5 text-sm">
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
  );
  const cta = (
    <Link
      to={`/try?board=${board}`}
      className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-base font-semibold text-primary-foreground transition hover:opacity-90 sm:mx-auto sm:w-auto sm:px-10"
    >
      {CTA_LABEL[concept] || "Answer 5 questions and find out"} <ArrowRight className="size-5" />
    </Link>
  );

  // Opening the app while logged in: go straight to the main inside page
  if (!loading && user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="space-y-20 pb-8 sm:space-y-24">
      {/* ---------- Hero: the student, then one button ---------- */}
      <section className="mx-auto pt-3 pb-0 sm:pt-5">
        <div className={stacked ? "" : "lg:grid lg:grid-cols-[minmax(0,1fr)_540px] lg:items-start lg:gap-10"}>
        <div className={stacked ? "mx-auto max-w-xl sm:text-center" : "mx-auto max-w-xl sm:text-center lg:mx-0 lg:text-left"}>
        <div
          role="radiogroup"
          aria-label="Exam board"
          className="flex w-full gap-1 rounded-2xl border border-border/60 bg-card p-1 sm:mx-auto sm:max-w-sm"
        >
          {VISIBLE_BOARDS.map((b) => (
            <button
              key={b.value}
              type="button"
              role="radio"
              aria-checked={board === b.value}
              onClick={() => setBoard(b.value)}
              className={cx(
                "h-10 flex-1 rounded-xl text-sm font-semibold transition",
                board === b.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {b.short}
            </button>
          ))}
        </div>

        <h1 className="mt-5 text-[2.1rem] font-bold leading-[1.1] tracking-tight sm:text-5xl">
          You&rsquo;re losing marks you don&rsquo;t know about.
        </h1>

        {loading ? (
          <div className="mt-6 flex flex-col gap-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="mx-auto h-4 w-40" />
          </div>
        ) : (
          <>
            {!ctaInArt && <div className="mt-5">{cta}</div>}
            <p className="mt-3 text-sm text-muted-foreground">No account needed.</p>
          </>
        )}

        {/* The grid needs the height these two links were taking; for that concept they follow the art. */}
        {!linksAfterArt && quietLinks}
        </div>

        {/* The product itself, in whichever composition the owner is looking at. */}
        <div className={stacked ? "mt-5" : linksAfterArt ? "mt-5 lg:mt-0" : "mt-4 lg:mt-0"}>
          <HeroArt concept={concept} cta={cta} />
        </div>
        {linksAfterArt && (
          <div className={stacked ? "mx-auto max-w-xl text-center" : "mx-auto max-w-xl sm:text-center lg:mx-0 lg:text-left"}>
            {quietLinks}
          </div>
        )}
        </div>
      </section>

      {/* ---------- Three steps, then the number ---------- */}
      <ThreeSteps />

      {/* ---------- Pricing (or the pilot card while the price is being settled) ---------- */}
      <section id="pricing" className="scroll-mt-[calc(var(--header-h)+1rem)]">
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
