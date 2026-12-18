// src/pages/Experiments.jsx
//
// The Lab hub: the list of experiments in one place, with what each one is worth to a student.
//
// What a card has to say, in this order: the experiment's one-line promise, the minutes it takes,
// the Paper 6 skill it drills, and where the student stands in it. Progress is the last line on
// purpose: a hub that reads like a settings page is a hub nobody opens.
//
// A lab appears only when its own switch says this visitor may open it, the same rule the door card
// on the Paper 6 screen uses.
import { ArrowRight, Clock3, FlaskConical, Target } from "lucide-react";
import { Link } from "react-router-dom";

import { useFeature } from "../lib/features";
import { LAB_REGISTRY } from "../lib/labRegistry";

function Progress({ lab }) {
  // The answer layer that records a lab run lands with stage zero. Until it exists every lab is
  // honestly "not started" rather than a number nobody measured.
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
      <span className="size-1.5 rounded-full bg-muted-foreground/50" aria-hidden="true" />
      {lab.progress ?? "Not started"}
    </span>
  );
}

function LabCard({ lab }) {
  return (
    <li>
      <Link
        to={lab.path}
        className="block min-w-0 rounded-2xl border border-border/60 bg-card p-4 transition hover:border-primary/60 hover:bg-muted/40 active:scale-[0.995] sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 text-base font-semibold leading-snug tracking-tight">{lab.title}</h2>
          <ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        </div>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{lab.promise}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5" aria-hidden="true" />
            {lab.minutes} minutes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Target className="size-3.5" aria-hidden="true" />
            {lab.skill}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3">
          <Progress lab={lab} />
          <span className="text-[11px] text-muted-foreground">Ends in a marked past-paper question</span>
        </div>
      </Link>
    </li>
  );
}

export default function Experiments() {
  const enzyme = useFeature(LAB_REGISTRY[0].key);
  const photosynthesis = useFeature(LAB_REGISTRY[1].key);
  const visible = {
    [LAB_REGISTRY[0].key]: enzyme.visible,
    [LAB_REGISTRY[1].key]: photosynthesis.visible,
  };
  const labs = LAB_REGISTRY.filter((lab) => visible[lab.key]);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <FlaskConical className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">
            The Lab{" "}
            <span dir="rtl" lang="ar" className="text-lg font-semibold">
              لاب
            </span>
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Paper 6, on your screen: you set the bench and take the readings yourself, and every lab
            ends in a real past-paper question that is marked.
          </p>
        </div>
      </div>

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
