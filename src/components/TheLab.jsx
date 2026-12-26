// src/components/TheLab.jsx
//
// المعمل - the door into the two virtual labs, on the Paper 6 surface.
//
// Why here: a student choosing Paper 6 is the one who needs the bench. The card appears the moment
// he picks that paper, carries both experiments, and each one opens in a tap. It is a card, not a
// modal: nothing is blocked, and the practice flow underneath carries on.
//
// Two rules keep it honest:
//   - a lab is listed only when its own switch says this visitor may open it (src/lib/labDoors.js
//     names the switch, src/lib/features.js reads it), so a student never sees a link into
//     something he cannot open, and a card with no labs left is not drawn at all;
//   - Dodo says one line, and only when she is switched on for this visitor too. She is not a
//     second thing to read: one line, above the card, and she does not appear again on it.
import { ArrowRight, FlaskConical } from "lucide-react";
import { Link } from "react-router-dom";

import { ENZYME_LAB } from "../features/defs/enzymeLab";
import { FOOD_LAB } from "../features/defs/foodTestsLab";
import { OSMOSIS_LAB } from "../features/defs/osmosisLab";
import { PHOTOSYNTHESIS_LAB } from "../features/defs/photosynthesisLab";
import { RESPIRATION_LAB } from "../features/defs/respirationLab";
import { TRANSPIRATION_LAB } from "../features/defs/transpirationLab";
import { useFeature } from "../lib/features";
import { doorByKey } from "../lib/labDoors";
import { MASCOT_FEATURE, MASCOT_NAME } from "../lib/mascot";

// What she says, in her own voice, once. A reason a student would accept, not a sales line.
export const LAB_MASCOT_LINE = "جرّب دي، دي بتجيب درجات في Paper 6.";

// Her, standing still, at the size of a sentence. The header's sprite is the same drawing, so she
// is recognisably the same character, and nothing here animates or moves.
function Dodo({ className }) {
  return (
    <span className={className} style={{ "--mascot-cell": "40px" }} aria-hidden="true">
      <span className="mascot__clip">
        <span className="mascot__rig">
          <span className="mascot__sprite" />
        </span>
      </span>
    </span>
  );
}

export default function TheLab({ className }) {
  const enzyme = useFeature(ENZYME_LAB.key);
  const osmosis = useFeature(OSMOSIS_LAB.key);
  const food = useFeature(FOOD_LAB.key);
  const photosynthesis = useFeature(PHOTOSYNTHESIS_LAB.key);
  const transpiration = useFeature(TRANSPIRATION_LAB.key);
  const respiration = useFeature(RESPIRATION_LAB.key);
  const mascot = useFeature(MASCOT_FEATURE);

  const labs = [
    { door: doorByKey(ENZYME_LAB.key), open: enzyme.visible },
    { door: doorByKey(OSMOSIS_LAB.key), open: osmosis.visible },
    { door: doorByKey(FOOD_LAB.key), open: food.visible },
    { door: doorByKey(TRANSPIRATION_LAB.key), open: transpiration.visible },
    { door: doorByKey(RESPIRATION_LAB.key), open: respiration.visible },
    { door: doorByKey(PHOTOSYNTHESIS_LAB.key), open: photosynthesis.visible },
  ].filter((lab) => lab.door && lab.open);

  // Nothing to open means no card: an empty المعمل would promise a lab the student cannot enter.
  if (labs.length === 0) return null;

  return (
    <div className={className}>
      {mascot.visible && (
        <div className="mb-2 flex items-end gap-2">
          <Dodo className="mascot shrink-0" />
          <p
            dir="rtl"
            lang="ar"
            className="relative min-w-0 flex-1 rounded-2xl rounded-bl-sm border border-border/60 bg-card px-3 py-2 text-sm leading-relaxed text-foreground"
          >
            <span className="sr-only">{MASCOT_NAME}: </span>
            {LAB_MASCOT_LINE}
          </p>
        </div>
      )}

      <section
        aria-label="لاب"
        className="min-w-0 rounded-2xl border border-border/60 bg-card p-4 sm:p-5"
      >
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <FlaskConical className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            {/* RTL for correct punctuation, left-aligned to line up with the line under it, the
                same way the dashboard's greeting is set. */}
            <h2 dir="rtl" lang="ar" className="text-left text-lg font-semibold tracking-tight">
              لاب
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Paper 6, on your screen: you take the readings yourself.
            </p>
          </div>
        </div>

        <ul className="mt-3 space-y-2">
          {labs.map(({ door }) => (
            <li key={door.key}>
              <Link
                to={door.path}
                className="flex min-h-14 items-center gap-3 rounded-xl border border-border/60 bg-background p-3 transition hover:border-primary/60 hover:bg-muted active:scale-[0.99]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-snug">{door.lab}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{door.blurb}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
