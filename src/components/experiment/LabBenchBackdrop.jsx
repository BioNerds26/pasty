// src/components/experiment/LabBenchBackdrop.jsx
//
// The bench, faint, under the short steps of a lab.
//
// The short steps (the promise, the prediction, Dodo's slot) are where the lab stops feeling like a
// bench and starts feeling like a form: a card at the top of a mostly empty screen. This puts the
// bench the student is about to use in that empty space, dimmed far enough that it cannot compete
// with text.
//
// Two rules, both his: it must not cost legibility at 392 in daylight, and it must not move. So
// there is no animation here at all, the still is drawn from the same palette as the bench itself,
// and it sits BELOW the step card rather than behind it, because the cards are opaque: a backdrop
// behind an opaque card would only show in the gaps, which is worse than nothing.
import LabStill from "./LabStill";

export default function LabBenchBackdrop({ labKey, className = "" }) {
  return (
    <div className={`pointer-events-none select-none ${className}`} aria-hidden="true">
      {/* Full drawing, no crop: a slice of a bench reads as abstract shapes, not as the bench. */}
      <LabStill labKey={labKey} className="h-auto w-full opacity-[0.22]" />
    </div>
  );
}
