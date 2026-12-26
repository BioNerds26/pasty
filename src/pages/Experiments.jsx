// src/pages/Experiments.jsx
//
// The Lab hub: the list of experiments in one place, with what each one is worth to a student.
//
// What a card has to say, in this order: a still of its own bench, the title, where the student
// stands in it, the promise in one line, and the minutes and skill. Progress sits second on purpose:
// it is the reason a student comes back to this page, so it cannot be the smallest thing on the
// card. The "ends in a marked question" line is said once at the top, because saying it on every
// card spends the only line a card has on the same sentence twice.
//
// A lab appears only when its own switch says this visitor may open it, the same rule the door card
// on the Paper 6 screen uses.
import { ArrowRight, Clock3, Target } from "lucide-react";
import { Link } from "react-router-dom";

import LabStill from "../components/experiment/LabStill";
import { ENZYME_LAB } from "../features/defs/enzymeLab";
import { FOOD_LAB } from "../features/defs/foodTestsLab";
import { OSMOSIS_LAB } from "../features/defs/osmosisLab";
import { PHOTOSYNTHESIS_LAB } from "../features/defs/photosynthesisLab";
import { RESPIRATION_LAB } from "../features/defs/respirationLab";
import { TRANSPIRATION_LAB } from "../features/defs/transpirationLab";
import { useFeature } from "../lib/features";
import { openLabs } from "../lib/labRegistry";

// The Arabic label is the one the lab surface already uses ("لاب", the same word the Paper 6 card
// uses), set alone as the heading the way the dashboard sets its own, with the English line under
// it. A half-translated "The Lab لاب" reads as two labels fighting for the same job.
function Progress({ lab }) {
  // The answer layer that records a lab run lands with the rest of stage zero. Until it exists every
  // lab is honestly "not started" rather than a number nobody measured; when it does exist, a
  // finished lab says what it earned, not "Complete".
  const progress = lab.progress ?? null;
  const done = progress?.state === "done";
  return (
    <span
      className={
        done
          ? "inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
          : "inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
      }
    >
      <span
        className={done ? "size-1.5 rounded-full bg-emerald-500" : "size-1.5 rounded-full bg-muted-foreground/50"}
        aria-hidden="true"
      />
      {done ? progress.label : "Not started"}
    </span>
  );
}

function LabCard({ lab }) {
  return (
    <li>
      <Link
        to={lab.path}
        className="tap block min-w-0 overflow-hidden rounded-2xl border border-border/60 bg-card transition hover:border-primary/60"
      >
        {/* The bench across the top of the card, fading into it, so the title sits on the card
            itself rather than on a drawing. */}
        <div className="relative h-24 overflow-hidden rounded-t-2xl bg-gradient-to-b from-sky-50 to-card">
          <LabStill labKey={lab.key} className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-card to-transparent" />
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 text-base font-semibold leading-snug tracking-tight">{lab.title}</h2>
            <ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          </div>
          <div className="mt-1.5">
            <Progress lab={lab} />
          </div>

          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{lab.promise}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5" aria-hidden="true" />
            {lab.minutes} minutes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Target className="size-3.5" aria-hidden="true" />
            {lab.skill}
          </span>
          </div>
        </div>
      </Link>
    </li>
  );
}

// The six labs, in the order the hub lists them. The keys live here rather than being read back off
// the feature hook, because the hook does not return one.
const LAB_KEYS = [
  ENZYME_LAB.key,
  OSMOSIS_LAB.key,
  FOOD_LAB.key,
  TRANSPIRATION_LAB.key,
  RESPIRATION_LAB.key,
  PHOTOSYNTHESIS_LAB.key,
];

export default function Experiments() {
  // One useFeature call per declared lab, never in a loop: the switch each lab names is the only
  // thing that decides whether its card is drawn.
  const features = [
    useFeature(LAB_KEYS[0]),
    useFeature(LAB_KEYS[1]),
    useFeature(LAB_KEYS[2]),
    useFeature(LAB_KEYS[3]),
    useFeature(LAB_KEYS[4]),
    useFeature(LAB_KEYS[5]),
  ];
  // The key comes from LAB_KEYS, not from the hook: useFeature returns state, declared, loading and
  // visible, and no key. Reading `.key` off it gave undefined for every lab and an empty hub.
  const labs = openLabs(LAB_KEYS, features);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 dir="rtl" lang="ar" className="text-left text-2xl font-semibold tracking-tight">
        لاب
      </h1>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Paper 6, on your screen: you set the bench and take the readings yourself. Every lab ends in a
        real past-paper question, marked the way the paper marks it.
      </p>

      {labs.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-sm text-muted-foreground">
          No labs are open for your account yet. They open here the moment they are switched on.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {labs.map((lab) => (
            <LabCard key={lab.key} lab={lab} />
          ))}
        </ul>
      )}
    </div>
  );
}
