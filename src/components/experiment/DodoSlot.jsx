// src/components/experiment/DodoSlot.jsx
//
// The 80-second hook's slot, which is what ships before the video exists.
//
// The order he set: the prediction tap, then this, then the bench. So this poses the question and
// does not answer it, and it never walks through the method.
//
// Two things are always here in every state: a way past it, and the script as text, so a student on
// a slow connection or a teacher reading ahead is not blocked by a video that will not load. Skip is
// a button at the same size as the button beside it, not a grey link under it, because a skip that
// looks like a disclaimer is a skip nobody takes. The YouTube alternative sits in the same slot when
// there is one to point at.
//
// When the AI video arrives it fills script.videoUrl and the same component renders it; nothing
// around it changes.
import { CirclePlay, RotateCcw, SkipForward } from "lucide-react";
import { useState } from "react";

import { visibleBeats } from "../../lib/labScript";

const secondary =
  "tap inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border/60 bg-transparent px-4 text-sm font-medium transition hover:bg-muted";

export default function DodoSlot({ script, onContinue, unlocked = false }) {
  const [scriptOpen, setScriptOpen] = useState(!script?.videoUrl);
  if (!script) return null;

  return (
    <section className="rounded-2xl border border-border/60 bg-card p-4 sm:p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Dodo explains · {script.seconds} seconds
      </p>
      <h2 className="mt-1 text-base font-semibold leading-snug">{script.title}</h2>

      {script.videoUrl ? (
        <video
          className="mt-3 w-full rounded-xl border border-border/60 bg-black"
          src={script.videoUrl}
          controls
          playsInline
        />
      ) : (
        <div className="mt-3 rounded-xl border border-dashed border-border/70 bg-muted/30 p-3">
          <p className="text-[12px] leading-snug text-muted-foreground">
            {unlocked
              ? "The film is not in the slot yet. This is what Dodo says, in the order she says it."
              : "The film is not in the slot yet. This is how it opens."}
          </p>
          {/* Before the first run this is the hook and nothing more: the opening line, which poses
              the question. The rest opens once the student has run the experiment, because a hook that
              can be read in full before the bench is not a hook. */}
          <ol className="mt-2 space-y-2">
            {visibleBeats(script, { unlocked, open: scriptOpen }).map((beat) => (
              <li key={beat.at} className="flex gap-2 text-[12px] leading-snug">
                <span className="w-14 shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                  {beat.at}
                </span>
                <span className="min-w-0 flex-1">{beat.line}</span>
              </li>
            ))}
          </ol>
          {!unlocked && (
            <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
              The rest of what Dodo says opens after your first run.
            </p>
          )}
        </div>
      )}

      {script.youtubeUrl && (
        <a
          href={script.youtubeUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-primary underline-offset-2 hover:underline"
        >
          <CirclePlay className="size-3.5" aria-hidden="true" />
          {script.youtubeLabel}
        </a>
      )}

      <div className="mt-3 flex gap-2">
        {unlocked ? (
          <button type="button" className={secondary} onClick={() => setScriptOpen((open) => !open)}>
            <RotateCcw className="size-4" aria-hidden="true" />
            {scriptOpen ? "Hide the script" : "Read the script"}
          </button>
        ) : null}
        <button
          type="button"
          className="tap inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          onClick={onContinue}
        >
          <SkipForward className="size-4" aria-hidden="true" />
          Skip to the bench
        </button>
      </div>
    </section>
  );
}
