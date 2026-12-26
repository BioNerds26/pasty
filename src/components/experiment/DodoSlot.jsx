// src/components/experiment/DodoSlot.jsx
//
// Dodo's slot, used twice: the hook that opens the experiment, and the explanation that unlocks
// after the first run.
//
// The owner's rules for this slot, and each one is here rather than in a stylesheet:
//   - the skip is a button the same size as the one beside it, sitting in the same row as Dodo's
//     name, never a small link or a grey line under the film. A skip that looks like a disclaimer
//     is a skip nobody takes, and the film is never a gate on the bench.
//   - the skip is there in every state, including the stills-and-script state that ships before any
//     film exists, so the flow is the same before and after the films arrive.
//   - the YouTube alternative opens in this same slot, with no autoplay, rather than sending the
//     student to another tab in the middle of the experiment.
//   - the transcript is always available for what the student is being shown. Before a film exists
//     the script is a hook and only its opening line is readable until the first run; once a film
//     exists the film itself carries the whole hook, so its transcript does too.
//   - the explanation is a second slot and it does not exist before the first attempt.
import { CirclePlay, FileText, SkipForward, X } from "lucide-react";
import { useState } from "react";

import { getYouTubeId } from "../../lib/practice";
import { transcriptBeats } from "../../lib/labScript";

export const SKIP_HOOK_LABEL = "Skip to the bench";
export const SKIP_EXPLANATION_LABEL = "Skip it";
export const SKIP_HINT = "You do not have to watch this to run the experiment.";

const skipButton =
  "tap inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90";

const secondary =
  "tap inline-flex h-11 min-w-0 flex-1 basis-40 items-center justify-center gap-2 rounded-xl border border-border/60 bg-transparent px-3 text-[13px] font-medium transition hover:bg-muted";

// One beat: what she says in Arabic, and under it the Latin terms the paper prints, kept on their
// own line so the two scripts never share a line and the browser cannot reorder the sentence.
function BeatLine({ beat }) {
  return (
    <span className="block">
      <span dir="rtl" lang="ar" className="block text-right">{beat.line}</span>
      {beat.terms?.length ? (
        <span dir="ltr" className="mt-0.5 block text-left text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          {beat.terms.join(" \u00b7 ")}
        </span>
      ) : null}
    </span>
  );
}

// The film, the YouTube alternative, or the script. One slot, three states, so the student never
// leaves the page to watch something and comes back to a different screen.
function SlotBody({ script, mode, beats, unlocked }) {
  const ytId = script.youtubeUrl ? getYouTubeId(script.youtubeUrl) : null;

  if (mode === "youtube" && ytId) {
    return (
      <div className="mt-3 aspect-video w-full overflow-hidden rounded-xl border border-border/60 bg-black">
        <iframe
          className="size-full"
          src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=0&rel=0`}
          title={script.title}
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  if (script.videoUrl) {
    return (
      <video
        className="mt-3 w-full rounded-xl border border-border/60 bg-black"
        src={script.videoUrl}
        controls
        playsInline
        preload="metadata"
      />
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-dashed border-border/70 bg-muted/30 p-3">
      <p className="text-[12px] leading-snug text-muted-foreground">
        {unlocked
          ? "The film is not in the slot yet. This is what Dodo says, in the order she says it."
          : "The film is not in the slot yet. This is how it opens."}
      </p>
      <ol className="mt-2 space-y-2">
        {beats.map((beat) => (
          <li key={beat.at} className="flex gap-2 text-[12px] leading-snug">
            <span className="w-14 shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
              {beat.at}
            </span>
            <span className="min-w-0 flex-1"><BeatLine beat={beat} /></span>
          </li>
        ))}
      </ol>
      {!unlocked && (
        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
          The rest of what Dodo says opens after your first run.
        </p>
      )}
    </div>
  );
}

export default function DodoSlot({
  script,
  onContinue,
  unlocked = false,
  variant = "hook",
  ran = false,
  continueLabel = "",
}) {
  const [mode, setMode] = useState("film");
  const [transcriptOpen, setTranscriptOpen] = useState(false);

  if (!script) return null;

  const explanation = variant === "explanation";
  // The second slot does not exist before the first attempt. Nothing is promised early.
  if (explanation && !ran) return null;

  const hasFilm = Boolean(script.videoUrl);
  const hasYoutube = Boolean(script.youtubeUrl) && Boolean(getYouTubeId(script.youtubeUrl));
  const beats = transcriptBeats(script, { hasFilm, unlocked: unlocked || explanation });
  const skipLabel = continueLabel || (explanation ? SKIP_EXPLANATION_LABEL : SKIP_HOOK_LABEL);

  return (
    <section
      aria-label={explanation ? "Dodo explains the result" : "Dodo explains the experiment"}
      className="rounded-2xl border border-border/60 bg-card p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        {/* Her face, at the size of a sentence, in the same row as the skip: the button is next to
            Dodo, not under a film she is in. She and the button share this row on their own, so the
            label never has to squeeze between them on a 390 phone. */}
        <span className="mascot shrink-0" style={{ "--mascot-cell": "36px" }} aria-hidden="true">
          <span className="mascot__clip">
            <span className="mascot__rig">
              <span className="mascot__sprite" />
            </span>
          </span>
        </span>
        {onContinue && (
          <button type="button" className={skipButton} onClick={onContinue} title={SKIP_HINT}>
            <SkipForward className="size-4" aria-hidden="true" />
            {skipLabel}
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Dodo {explanation ? "explains the result" : "explains"} · {script.seconds} seconds
      </p>
      <h2 dir="rtl" lang="ar" className="mt-0.5 text-right text-base font-semibold leading-snug">{script.title}</h2>

      <SlotBody
        script={script}
        mode={mode}
        beats={beats}
        unlocked={unlocked || explanation}
      />

      {(hasYoutube || hasFilm) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {hasYoutube && (
            <button
              type="button"
              className={secondary}
              aria-pressed={mode === "youtube"}
              onClick={() => setMode((m) => (m === "youtube" ? "film" : "youtube"))}
            >
              {mode === "youtube" ? (
                <>
                  <X className="size-4" aria-hidden="true" />
                  Close the video
                </>
              ) : (
                <>
                  <CirclePlay className="size-4" aria-hidden="true" />
                  {script.youtubeLabel || "Watch it on YouTube"}
                </>
              )}
            </button>
          )}
          {/* The transcript is for what is playing. In the stills state the words are already on
              the screen, so a transcript button there would only open the same sentences again. */}
          {beats.length > 0 && (
            <button
              type="button"
              className={secondary}
              aria-pressed={transcriptOpen}
              onClick={() => setTranscriptOpen((open) => !open)}
            >
              <FileText className="size-4" aria-hidden="true" />
              {transcriptOpen ? "Hide the transcript" : "Read the transcript"}
            </button>
          )}
        </div>
      )}

      {transcriptOpen && beats.length > 0 && (
        <ol className="mt-2 space-y-2 rounded-xl border border-border/60 bg-muted/30 p-3">
          {beats.map((beat) => (
            <li key={`t-${beat.at}`} className="flex gap-2 text-[12px] leading-snug">
              <span className="w-14 shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                {beat.at}
              </span>
              <span className="min-w-0 flex-1"><BeatLine beat={beat} /></span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
